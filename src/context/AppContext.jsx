import React, { createContext, useContext, useState, useEffect } from 'react';
import { INITIAL_QRS, INITIAL_EMERGENCIES, INITIAL_REPORTS } from '../data/mockData';
import { getDeviceLocation } from '../utils/geoUtils';
import { sendOperatorPushAlert } from '../utils/pushAlert';
import {
  supabase,
  isSupabaseConfigured,
  mapQrFromDb,
  mapQrToDb,
  mapEmergencyFromDb,
  mapEmergencyToDb,
  mapReportFromDb,
  mapReportToDb
} from '../utils/supabaseClient';

const AppContext = createContext(null);

function getPrintedSkusMap() {
  try {
    const raw = localStorage.getItem('ev_printed_skus');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function savePrintedSkusMap(map) {
  try {
    localStorage.setItem('ev_printed_skus', JSON.stringify(map));
  } catch (e) {
    console.error('Error saving printed skus', e);
  }
}

function safeSetQrListStorage(list) {
  try {
    safeSetQrListStorage(list);
  } catch (e) {
    console.warn('localStorage quota exceeded for ev_qr_list, skipping local cache:', e);
  }
}

async function fetchAllQrsFromSupabase() {
  if (!supabase) return [];
  const allRows = [];
  const pageSize = 1000;
  let from = 0;
  while (true) {
    const { data, error } = await supabase
      .from('qrs')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    allRows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return allRows;
}

async function fetchAllSkusFromSupabase() {
  if (!supabase) return [];
  const allSkus = [];
  const pageSize = 1000;
  let from = 0;
  while (true) {
    const { data, error } = await supabase
      .from('qrs')
      .select('sku')
      .range(from, from + pageSize - 1);
    if (error) break;
    if (!data || data.length === 0) break;
    allSkus.push(...data.map(r => (r.sku || '').toUpperCase()).filter(Boolean));
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return allSkus;
}

export function AppProvider({ children }) {
  const [qrList, setQrList] = useState(() => {
    const saved = localStorage.getItem('ev_qr_list');
    const printedMap = getPrintedSkusMap();
    let list = [];
    if (saved) {
      try {
        list = JSON.parse(saved);
      } catch {
        list = [];
      }
    }

    if (!list || list.length === 0) {
      list = INITIAL_QRS || [];
    }

    // Normalizar SKUs y deduplicar para evitar duplicados en pantalla
    const seen = new Set();
    const deduped = [];
    for (const q of list) {
      const clean = (q.sku || '').replace(/[#-]/g, '').toUpperCase();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        deduped.push({
          ...q,
          sku: clean,
          isPrinted: Boolean(printedMap[clean] || q.isPrinted),
          printedAt: printedMap[clean] || q.printedAt || null
        });
      }
    }
    list = deduped;

    // Reconciliación: Si existen emergencias registradas en localStorage con datos de titular y vehículo,
    // garantizar que ese sticker aparezca en qrList como 'active' (Lleno / Entregado)
    try {
      const savedEmgs = localStorage.getItem('ev_emergencies');
      if (savedEmgs) {
        const emgs = JSON.parse(savedEmgs);
        emgs.forEach(emg => {
          if (emg.sku && emg.holderName && emg.holderName !== 'Usuario Escudo Vial') {
            const cleanSku = emg.sku.replace(/[#-]/g, '').toUpperCase();
            const existingIndex = list.findIndex(q => q.sku === cleanSku);
            const qrObj = {
              sku: cleanSku,
              status: 'active',
              category: 'Auto',
              scansCount: 1,
              activatedAt: emg.createdAt || new Date().toISOString(),
              holder: {
                name: emg.holderName,
                cedula: emg.cedula || 'V-00.000.000',
                phone: emg.phone || '0414-0000000',
                vehicle: emg.vehicle || 'Vehículo Particular',
                plate: emg.vehicle?.match(/\((.*?)\)/)?.[1] || 'S/P',
                bloodType: 'O+',
                emergencyContactName: 'Familiar de Contacto',
                emergencyContactPhone: emg.phone || '0414-0000000',
                insurancePolicy: `Póliza Escudo Vial 24/7 #${cleanSku}`
              }
            };
            if (existingIndex >= 0) {
              list[existingIndex] = { ...list[existingIndex], ...qrObj };
            } else {
              list.push(qrObj);
            }
          }
        });
      }
    } catch (e) {
      console.warn("Reconciliación de emergencias:", e);
    }

    return list;
  });

  const [emergencies, setEmergencies] = useState(() => {
    const saved = localStorage.getItem('ev_emergencies');
    if (!saved) return INITIAL_EMERGENCIES || [];
    try {
      const parsed = JSON.parse(saved);
      return parsed.map(e => ({
        ...e,
        sku: e.sku ? e.sku.replace(/[#-]/g, '').toUpperCase() : 'EV8842VE'
      }));
    } catch {
      return INITIAL_EMERGENCIES || [];
    }
  });

  const [reports, setReports] = useState(() => {
    const saved = localStorage.getItem('ev_reports');
    if (!saved) return INITIAL_REPORTS || [];
    try {
      const parsed = JSON.parse(saved);
      return parsed.filter(r => r.id !== 'rep-201' && r.id !== 'rep-202');
    } catch {
      return INITIAL_REPORTS || [];
    }
  });

  const [activeSku, setActiveSku] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const skuParam = params.get('sku');
    const pathMatch = window.location.pathname.match(/\/v\/([A-Za-z0-9_-]+)/);
    const pathSku = pathMatch ? pathMatch[1] : null;
    const finalSku = pathSku || skuParam || 'EV8842VE';
    return finalSku.replace(/[#-]/g, '').toUpperCase();
  });

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [unreadAlert, setUnreadAlert] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [typingByEmergency, setTypingByEmergency] = useState({});
  const sbChannelRef = React.useRef(null);
  const typingTimeoutsRef = React.useRef({});
  const [adminUsername, setAdminUsername] = useState(() => {
    return localStorage.getItem('ev_admin_user') || 'Operador Alpha';
  });
  const [adminPassword, setAdminPassword] = useState(() => {
    return localStorage.getItem('ev_admin_pass') || '12345';
  });

  const updateAdminCredentials = (newUser, newPass) => {
    if (newUser) {
      setAdminUsername(newUser);
      localStorage.setItem('ev_admin_user', newUser);
    }
    if (newPass) {
      setAdminPassword(newPass);
      localStorage.setItem('ev_admin_pass', newPass);
    }
    return true;
  };

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(() => {
    return localStorage.getItem('ev_admin_auth') === 'true';
  });

  // Pedir permiso de ubicación GPS automáticamente al abrir la app (Estilo Google)
  useEffect(() => {
    getDeviceLocation().then(loc => {
      if (loc) {
        setCurrentLocation(loc);
      }
    });
  }, []);

  // Sincronización con Supabase (Nube en Tiempo Real) o Servidor Central Local (/api/database)
  useEffect(() => {
    let isMounted = true;
    let evtSource = null;
    let channel = null;
    let sbChannel = null;

    if (isSupabaseConfigured && supabase) {
      // MODO NUBE: Supabase PostgreSQL + Realtime WebSockets
      Promise.all([
        fetchAllQrsFromSupabase().then(data => ({ data })),
        supabase.from('emergencies').select('*').order('created_at', { ascending: false }),
        supabase.from('reports').select('*').order('created_at', { ascending: false })
      ]).then(([qrsRes, emgRes, repRes]) => {
        if (!isMounted) return;
        
        const mappedEmgs = emgRes.data ? emgRes.data.map(mapEmergencyFromDb) : [];
        if (emgRes.data) {
          setEmergencies(mappedEmgs);
          localStorage.setItem('ev_emergencies', JSON.stringify(mappedEmgs));
        }

        if (repRes.data) {
          const mappedReps = repRes.data.map(mapReportFromDb);
          setReports(mappedReps);
          localStorage.setItem('ev_reports', JSON.stringify(mappedReps));
        }

        // Cargar QRs de Supabase y reconciliar con cualquier conductor activo registrado en emergencias
        let rawMappedQrs = (qrsRes.data && qrsRes.data.length > 0) ? qrsRes.data.map(mapQrFromDb) : [];
        
        // Reconciliación: Si hay clientes registrados en emergencias (ej. José pepito en EV3362VE)
        // asegurar que aparezcan como QRs activos en todas las computadoras
        mappedEmgs.forEach(emg => {
          if (emg.sku && emg.holderName && emg.holderName !== 'Usuario Escudo Vial') {
            const cleanSku = emg.sku.replace(/[#-]/g, '').toUpperCase();
            const existingIdx = rawMappedQrs.findIndex(q => q.sku.toUpperCase() === cleanSku);
            const activeHolder = {
              name: emg.holderName,
              cedula: emg.cedula || 'V-00.000.000',
              phone: emg.phone || '0414-0000000',
              vehicle: emg.vehicle?.replace(/\s*\([^)]*\)\s*$/, '') || 'Vehículo Particular',
              plate: emg.vehicle?.match(/\((.*?)\)/)?.[1] || 'S/P',
              bloodType: 'O+',
              emergencyContactName: 'Familiar de Contacto',
              emergencyContactPhone: emg.phone || '0414-0000000',
              insurancePolicy: `Póliza Escudo Vial 24/7 #${cleanSku}`,
              isPrinted: false
            };
            if (existingIdx >= 0 && !rawMappedQrs[existingIdx].holder?.name) {
              rawMappedQrs[existingIdx] = {
                ...rawMappedQrs[existingIdx],
                status: 'active',
                holder: { ...(rawMappedQrs[existingIdx].holder || {}), ...activeHolder }
              };
            }
          }
        });

        if (rawMappedQrs.length > 0) {
          const printedMap = getPrintedSkusMap();
          const seen = new Set();
          const deduped = [];
          for (const q of rawMappedQrs) {
            const clean = (q.sku || '').toUpperCase();
            if (clean && !seen.has(clean)) {
              seen.add(clean);
              const isPrintedFromDb = Boolean(q.isPrinted || q.holder?.isPrinted);
              const isPrintedFromLocal = Boolean(printedMap[clean]);
              const effectivePrinted = isPrintedFromDb || isPrintedFromLocal;
              const effectivePrintedAt = q.printedAt || q.holder?.printedAt || printedMap[clean] || null;
              if (effectivePrinted) {
                printedMap[clean] = effectivePrintedAt || new Date().toISOString();
              }
              deduped.push({
                ...q,
                isPrinted: effectivePrinted,
                printedAt: effectivePrinted ? (effectivePrintedAt || new Date().toISOString()) : null
              });
            }
          }
          savePrintedSkusMap(printedMap);
          setQrList(deduped);
          safeSetQrListStorage(deduped);
        }
      }).catch(err => {
        console.warn("Error cargando datos de Supabase:", err);
      });

      // Suscripción a eventos Realtime de Supabase
      sbChannel = supabase.channel('escudo_vial_cloud_sync')
        .on('broadcast', { event: 'typing' }, ({ payload }) => {
          if (!isMounted || !payload?.emergencyId) return;
          const { emergencyId, isTyping } = payload;
          setTypingByEmergency(prev => ({ ...prev, [emergencyId]: Boolean(isTyping) }));
          if (typingTimeoutsRef.current[emergencyId]) {
            clearTimeout(typingTimeoutsRef.current[emergencyId]);
          }
          if (isTyping) {
            typingTimeoutsRef.current[emergencyId] = setTimeout(() => {
              setTypingByEmergency(prev => ({ ...prev, [emergencyId]: false }));
            }, 3500);
          }
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'emergencies' }, (payload) => {
          if (!isMounted) return;
          if (payload.eventType === 'INSERT') {
            const newEmg = mapEmergencyFromDb(payload.new);
            setEmergencies(prev => [newEmg, ...prev.filter(e => e.id !== newEmg.id)]);
            setUnreadAlert(newEmg);
            playEmergencyAudio();
          } else if (payload.eventType === 'UPDATE') {
            const updated = mapEmergencyFromDb(payload.new);
            setEmergencies(prev => prev.map(e => {
              if (e.id === updated.id) {
                if (Array.isArray(updated.notes) && updated.notes.length > (e.notes?.length || 0)) {
                  const firstNote = updated.notes[0];
                  const lastNote = updated.notes[updated.notes.length - 1];
                  if (firstNote?.text?.includes('Alerta S.O.S reiterada')) {
                    setUnreadAlert(updated);
                    playEmergencyAudio();
                  } else if (lastNote?.sender === 'usuario' || lastNote?.sender === 'central') {
                    playChatAudio();
                  }
                }
                return updated;
              }
              return e;
            }));
          } else if (payload.eventType === 'DELETE') {
            setEmergencies(prev => prev.filter(e => e.id !== payload.old.id));
          }
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'qrs' }, (payload) => {
          if (!isMounted) return;
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const rawUpdated = mapQrFromDb(payload.new);
            const printedMap = getPrintedSkusMap();
            const clean = (rawUpdated.sku || '').toUpperCase();
            const isPrinted = Boolean(rawUpdated.isPrinted !== undefined ? rawUpdated.isPrinted : printedMap[clean]);
            const printedAt = rawUpdated.printedAt || printedMap[clean] || null;
            if (isPrinted) {
              printedMap[clean] = printedAt || new Date().toISOString();
            } else {
              delete printedMap[clean];
            }
            savePrintedSkusMap(printedMap);

            const updatedQr = {
              ...rawUpdated,
              isPrinted,
              printedAt
            };
            setQrList(prev => {
              const idx = prev.findIndex(q => q.sku.toUpperCase() === clean);
              if (idx >= 0) {
                const copy = [...prev];
                copy[idx] = { ...copy[idx], ...updatedQr };
                return copy;
              }
              return [updatedQr, ...prev];
            });
          } else if (payload.eventType === 'DELETE') {
            const deletedSku = payload.old?.sku ? payload.old.sku.toUpperCase() : '';
            if (deletedSku) {
              setQrList(prev => prev.filter(q => q.sku.toUpperCase() !== deletedSku));
            }
          }
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, (payload) => {
          if (!isMounted) return;
          if (payload.eventType === 'INSERT') {
            const rep = mapReportFromDb(payload.new);
            setReports(prev => [rep, ...prev.filter(r => r.id !== rep.id)]);
          } else if (payload.eventType === 'UPDATE') {
            const rep = mapReportFromDb(payload.new);
            setReports(prev => prev.map(r => r.id === rep.id ? rep : r));
          }
        })
        .subscribe();
      sbChannelRef.current = sbChannel;
    } else {
      // MODO LOCAL / DESARROLLO: Cargar estado del servidor Vite Express mock
      fetch('/api/database')
        .then(res => res.json())
        .then(db => {
          if (!isMounted || !db) return;
          if (Array.isArray(db.qrList) && db.qrList.length > 0) {
            setQrList(db.qrList);
            safeSetQrListStorage(db.qrList);
          }
          if (Array.isArray(db.emergencies)) {
            setEmergencies(db.emergencies);
            localStorage.setItem('ev_emergencies', JSON.stringify(db.emergencies));
          }
          if (Array.isArray(db.reports)) {
            setReports(db.reports);
            localStorage.setItem('ev_reports', JSON.stringify(db.reports));
          }
        })
        .catch(() => {});

      // Conectar a Stream SSE local
      try {
        evtSource = new EventSource('/api/database/stream');
        evtSource.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data);
            if (payload?.data) {
              const { qrList: incomingQrs, emergencies: incomingEmgs, reports: incomingReps } = payload.data;
              if (Array.isArray(incomingQrs)) setQrList(incomingQrs);
              if (Array.isArray(incomingEmgs)) setEmergencies(incomingEmgs);
              if (Array.isArray(incomingReps)) setReports(incomingReps);
              if (payload.type === 'NEW_EMERGENCY') {
                playEmergencyAudio();
              }
            }
          } catch {
            // Ignorar parse error
          }
        };
      } catch {
        // Ignorar fallback
      }
    }

    // Sincronización entre pestañas en el mismo navegador (BroadcastChannel)
    try {
      channel = new BroadcastChannel('escudo_vial_sync');
      channel.onmessage = (event) => {
        const { type, data } = event.data;
        if (type === 'NEW_EMERGENCY' || type === 'REITERATE_EMERGENCY') {
          setEmergencies(prev => [data, ...prev.filter(e => e.id !== data.id)]);
          setUnreadAlert(data);
          playEmergencyAudio();
        } else if (type === 'UPDATE_EMERGENCY') {
          setEmergencies(prev => prev.map(e => {
            if (e.id === data.id) {
              if (Array.isArray(data.notes) && data.notes.length > (e.notes?.length || 0)) {
                const lastNote = data.notes[data.notes.length - 1];
                if (lastNote?.sender === 'usuario' || lastNote?.sender === 'central') {
                  playChatAudio();
                }
              }
              return data;
            }
            return e;
          }));
        } else if (type === 'TYPING_STATUS') {
          if (data?.emergencyId) {
            setTypingByEmergency(prev => ({ ...prev, [data.emergencyId]: Boolean(data.isTyping) }));
            if (typingTimeoutsRef.current[data.emergencyId]) {
              clearTimeout(typingTimeoutsRef.current[data.emergencyId]);
            }
            if (data.isTyping) {
              typingTimeoutsRef.current[data.emergencyId] = setTimeout(() => {
                setTypingByEmergency(prev => ({ ...prev, [data.emergencyId]: false }));
              }, 3500);
            }
          }
        } else if (type === 'NEW_REPORT') {
          setReports(prev => [data, ...prev.filter(r => r.id !== data.id)]);
        } else if (type === 'UPDATE_QR') {
          setQrList(prev => prev.map(q => q.sku.toUpperCase() === data.sku.toUpperCase() ? data : q));
        } else if (type === 'BATCH_QRS') {
          setQrList(prev => {
            const existingSkus = new Set(prev.map(q => q?.sku ? q.sku.toUpperCase() : ''));
            const toAdd = data.filter(d => !existingSkus.has(d?.sku ? d.sku.toUpperCase() : ''));
            return [...toAdd, ...prev];
          });
        } else if (type === 'DELETE_QR') {
          setQrList(prev => prev.filter(q => q.sku.toUpperCase() !== data.sku.toUpperCase()));
        } else if (type === 'DELETE_EMERGENCY') {
          setEmergencies(prev => prev.filter(e => e.id !== data.id));
        } else if (type === 'CLEAR_RESOLVED') {
          setEmergencies(prev => prev.filter(e => e.status !== 'resuelto'));
        }
      };
    } catch {
      // Ignorar fallback
    }

    return () => {
      isMounted = false;
      if (sbChannel) supabase.removeChannel(sbChannel);
      if (evtSource) evtSource.close();
      if (channel) channel.close();
    };
  }, [soundEnabled]);

  useEffect(() => {
    safeSetQrListStorage(qrList);
  }, [qrList]);

  useEffect(() => {
    localStorage.setItem('ev_emergencies', JSON.stringify(emergencies));
  }, [emergencies]);

  useEffect(() => {
    localStorage.setItem('ev_reports', JSON.stringify(reports));
  }, [reports]);

  const playEmergencyAudio = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.3);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.6);
      gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.8);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.8);
    } catch {
      // AudioContext bloqueado
    }
  };

  const playChatAudio = () => {
    try {
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtxClass) return;
      const audioCtx = new AudioCtxClass();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // Nota Re5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.12); // Nota La5
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.25);
    } catch {
      // Audio bloqueado
    }
  };

  const broadcastMessage = (type, data) => {
    try {
      const channel = new BroadcastChannel('escudo_vial_sync');
      channel.postMessage({ type, data });
      channel.close();
    } catch {
      // Ignorar
    }
  };

  const syncServer = (type, payload) => {
    broadcastMessage(type, payload);
    fetch('/api/database', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, payload })
    }).catch(() => {});

    // Sincronización transparente con Supabase en la Nube
    if (isSupabaseConfigured && supabase) {
      try {
        if (type === 'NEW_EMERGENCY' || type === 'UPDATE_EMERGENCY' || type === 'REITERATE_EMERGENCY') {
          const dbEmg = mapEmergencyToDb(payload);
          if (dbEmg) supabase.from('emergencies').upsert(dbEmg).then(null, (e) => console.warn('Supabase emg error:', e));
        } else if (type === 'DELETE_EMERGENCY') {
          supabase.from('emergencies').delete().eq('id', payload.id).then(null, (e) => console.warn('Supabase del emg error:', e));
        } else if (type === 'CLEAR_RESOLVED') {
          supabase.from('emergencies').delete().eq('status', 'resuelto').then(null, (e) => console.warn('Supabase clear error:', e));
        } else if (type === 'UPDATE_QR') {
          const dbQr = mapQrToDb(payload);
          if (dbQr) supabase.from('qrs').upsert(dbQr).then(null, (e) => console.warn('Supabase qr error:', e));
        } else if (type === 'BATCH_QRS') {
          if (Array.isArray(payload) && payload.length > 0) {
            const dbQrs = payload.map(mapQrToDb);
            supabase.from('qrs').upsert(dbQrs).then(null, (e) => console.warn('Supabase batch qr error:', e));
          }
        } else if (type === 'DELETE_QR') {
          supabase.from('qrs').delete().eq('sku', payload.sku).then(null, (e) => console.warn('Supabase del qr error:', e));
        } else if (type === 'TYPING_STATUS') {
          if (data?.emergencyId) {
            setTypingByEmergency(prev => ({ ...prev, [data.emergencyId]: Boolean(data.isTyping) }));
            if (typingTimeoutsRef.current[data.emergencyId]) {
              clearTimeout(typingTimeoutsRef.current[data.emergencyId]);
            }
            if (data.isTyping) {
              typingTimeoutsRef.current[data.emergencyId] = setTimeout(() => {
                setTypingByEmergency(prev => ({ ...prev, [data.emergencyId]: false }));
              }, 3500);
            }
          }
        } else if (type === 'NEW_REPORT') {
          const dbRep = mapReportToDb(payload);
          if (dbRep) supabase.from('reports').upsert(dbRep).then(null, (e) => console.warn('Supabase rep error:', e));
        }
      } catch (err) {
        console.warn('Supabase sync error:', err);
      }
    }
  };

  const currentQr = qrList.find(q => q.sku.toUpperCase() === activeSku.toUpperCase()) || {
    sku: activeSku,
    status: 'inactive',
    holder: null,
    scansCount: 0
  };

  // 1. DISPARAR EMERGENCIA CON DESPACHO INMEDIATO A SUPABASE (0ms de retraso)
  // 0. VERIFICAR AUTENTICIDAD DE UN QR EN SUPABASE (BLOQUEA CÓDIGOS INVENTADOS)
  const verifyQrBySku = async (sku) => {
    const cleanSku = (sku || '').replace(/[#-]/g, '').toUpperCase();
    if (!cleanSku) return null;

    const localMatch = qrList.find(q => q.sku.toUpperCase() === cleanSku);
    if (localMatch) return localMatch;

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('qrs')
          .select('*')
          .eq('sku', cleanSku)
          .maybeSingle();
        if (!error && data) {
          const mapped = mapQrFromDb(data);
          setQrList(prev => (prev.some(q => q.sku.toUpperCase() === cleanSku) ? prev : [mapped, ...prev]));
          return mapped;
        }
      } catch (e) {
        console.warn('Error verificando QR en Supabase:', e);
      }
    }
    return null;
  };

  const triggerSos = async ({ sku, cedula, phone, reporterType, customAddress = null, detectedCoords = null }) => {
    const targetSku = (sku || activeSku || '').replace(/[#-]/g, '').toUpperCase();
    let qrRecord = qrList.find(q => q.sku.toUpperCase() === targetSku);
    if (!qrRecord) {
      qrRecord = await verifyQrBySku(targetSku);
    }
    if (!qrRecord || qrRecord.status !== 'active') {
      console.warn('Bloqueado S.O.S: QR no registrado o inactivo:', targetSku);
      return null;
    }
    const randomNum = Math.floor(1000 + Math.random() * 9000);

    const locationData = {
      lat: detectedCoords?.lat || currentLocation?.lat || 10.4880,
      lng: detectedCoords?.lng || currentLocation?.lng || -66.8792,
      address: customAddress && customAddress.trim() 
        ? customAddress.trim() 
        : (detectedCoords?.address || currentLocation?.address || "Autopista Francisco Fajardo, El Recreo, Caracas"),
      gpsAccuracy: detectedCoords?.accuracy || currentLocation?.accuracy || "Aproximada en vivo"
    };

    // CONTROL ANTI-DUPLICADOS: Si ya existe un caso activo para este vehículo, actualizarlo en lugar de crear 5 tarjetas iguales
    const existingActive = emergencies.find(e => 
      e?.sku && e.sku.toUpperCase() === targetSku && e.status !== 'resuelto'
    );

    if (existingActive) {
      const existingNotes = Array.isArray(existingActive.notes) ? existingActive.notes : [];
      const updatedEmergency = {
        ...existingActive,
        status: 'critico',
        location: locationData,
        notes: [
          {
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            text: `Alerta S.O.S reiterada por ${reporterType === 'titular' ? 'el conductor titular' : 'un testigo'} en ${locationData.address}`
          },
          ...existingNotes
        ]
      };

      setEmergencies(prev => prev.map(e => e.id === existingActive.id ? updatedEmergency : e));
      setUnreadAlert(updatedEmergency);
      playEmergencyAudio();

      if (isSupabaseConfigured && supabase) {
        try {
          const dbEmg = mapEmergencyToDb(updatedEmergency);
          await supabase.from('emergencies').upsert(dbEmg);
        } catch (err) {
          console.error("Error actualizando emergencia en Supabase:", err);
        }
      }

      syncServer('REITERATE_EMERGENCY', updatedEmergency);
      sendOperatorPushAlert(updatedEmergency, true);
      return updatedEmergency;
    }

    const newEmergency = {
      id: `emg-${Date.now()}`,
      folio: `#SOS-${randomNum}-CRT`,
      sku: targetSku,
      holderName: qrRecord?.holder?.name || 'Usuario Escudo Vial',
      cedula: cedula || qrRecord?.holder?.cedula || 'V-00.000.000',
      phone: phone || qrRecord?.holder?.phone || 'Sin número',
      reporterType: reporterType || 'titular',
      status: 'critico',
      createdAt: new Date().toISOString(),
      location: locationData,
      vehicle: qrRecord?.holder?.vehicle 
        ? `${qrRecord.holder.vehicle} (${qrRecord.holder.plate || ''})` 
        : "Vehículo en vía",
      dispatchedUnit: null,
      notes: [
        { 
          time: "Justo ahora", 
          text: `Alerta S.O.S despachada por ${reporterType === 'titular' ? 'el conductor titular' : 'un testigo en vía'} en ${locationData.address}` 
        }
      ]
    };

    // Actualizar estado local inmediatamente
    setEmergencies(prev => [newEmergency, ...prev]);
    setUnreadAlert(newEmergency);
    playEmergencyAudio();

    // Guardar DIRECTAMENTE en Supabase Cloud con inserción inmediata
    if (isSupabaseConfigured && supabase) {
      try {
        const dbEmg = mapEmergencyToDb(newEmergency);
        await supabase.from('emergencies').insert(dbEmg);
      } catch (err) {
        console.error("Error enviando emergencia a Supabase:", err);
      }
    }

    syncServer('NEW_EMERGENCY', newEmergency);
    sendOperatorPushAlert(newEmergency, false);

    setQrList(prev => prev.map(q => {
      if (q?.sku && q.sku.toUpperCase() === targetSku) {
        return { 
          ...q, 
          scansCount: (q.scansCount || 0) + 1,
          lastLocation: locationData
        };
      }
      return q;
    }));

    // Búsqueda en segundo plano de GPS de mayor precisión sin demorar el despacho
    if (!detectedCoords || !detectedCoords.lat) {
      getDeviceLocation().then(geo => {
        if (geo && (geo.lat !== locationData.lat || geo.lng !== locationData.lng || geo.address !== locationData.address)) {
          const refinedLocation = {
            lat: geo.lat,
            lng: geo.lng,
            address: geo.address || locationData.address,
            gpsAccuracy: geo.accuracy || "GPS Alta Precisión"
          };
          setEmergencies(prev => prev.map(e => e.id === newEmergency.id ? { ...e, location: refinedLocation } : e));
          if (isSupabaseConfigured && supabase) {
            supabase.from('emergencies').update({ location: refinedLocation }).eq('id', newEmergency.id).then(null, () => {});
          }
          syncServer('UPDATE_EMERGENCY', { ...newEmergency, location: refinedLocation });
        }
      }).catch(() => {});
    }

    return newEmergency;
  };

  // 2. ACTIVAR QR
  const activateQr = async (payload) => {
    const {
      sku,
      photoUrl = '',
      firstName = '',
      lastName = '',
      name = '',
      cedula = '',
      birthDate = '',
      gender = '',
      languages = '',
      bloodType = 'O+',
      organDonor = false,
      dnr = false,
      transfusionRestriction = false,
      allergies = '',
      implants = '',
      communicationNeeds = '',
      chronicConditions = '',
      medications = '',
      insuranceCompany = '',
      insurancePolicyNumber = '',
      phone = '',
      emergencyContacts = [],
      documents = []
    } = payload;

    const targetSku = (sku || activeSku).replace(/[#-]/g, '').toUpperCase();
    let locationData = null;
    try {
      const geo = await getDeviceLocation();
      locationData = { lat: geo.lat, lng: geo.lng, address: geo.address };
    } catch {
      // Ignorar
    }

    const fullName = name.trim() || [firstName.trim(), lastName.trim()].filter(Boolean).join(' ') || 'Usuario Escudo Vial';
    const validContacts = Array.isArray(emergencyContacts)
      ? emergencyContacts.filter(c => (c.name || '').trim() || (c.phone || '').trim())
      : [];
    const firstEmergency = validContacts[0] || {};
    const validDocs = Array.isArray(documents) ? documents : [];

    const holderPayload = {
      name: fullName,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      photoUrl,
      cedula: cedula.trim(),
      birthDate,
      gender,
      languages: languages.trim(),
      bloodType: bloodType || 'O+',
      organDonor: Boolean(organDonor),
      dnr: Boolean(dnr),
      transfusionRestriction: Boolean(transfusionRestriction),
      allergies: allergies.trim(),
      implants: implants.trim(),
      communicationNeeds: communicationNeeds.trim(),
      chronicConditions: chronicConditions.trim(),
      medications: medications.trim(),
      insuranceCompany: insuranceCompany.trim(),
      insurancePolicyNumber: insurancePolicyNumber.trim(),
      phone: phone.trim() || firstEmergency.phone || '',
      emergencyContacts: validContacts,
      documents: validDocs,
      emergencyContactName: firstEmergency.name || 'Contacto de Emergencia',
      emergencyContactPhone: firstEmergency.phone || phone.trim() || '',
      insurancePolicy: insurancePolicyNumber.trim()
        ? `${insuranceCompany.trim() || 'Seguro'} #${insurancePolicyNumber.trim()}`
        : `Póliza Escudo Vial 24/7 #${targetSku}`
    };

    // SEGURIDAD: Verificar que el SKU exista previamente en el sistema (generado en el Panel)
    let verifiedQr = qrList.find(q => q.sku.replace(/[#-]/g, '').toUpperCase() === targetSku);
    if (!verifiedQr) {
      verifiedQr = await verifyQrBySku(targetSku);
    }
    if (!verifiedQr) {
      throw new Error('Código QR no válido o no registrado en el sistema.');
    }
    if (verifiedQr.status === 'anulado') {
      throw new Error('Este sticker ha sido anulado. Comuníquese con Escudo Vial.');
    }

    let updatedObj = {
      ...verifiedQr,
      sku: targetSku,
      status: 'active',
      activatedAt: new Date().toISOString(),
      scansCount: (verifiedQr.scansCount || 0) + 1,
      lastLocation: locationData || verifiedQr.lastLocation,
      holder: {
        ...verifiedQr.holder,
        ...holderPayload
      }
    };

    setQrList(prev => {
      const exists = prev.some(q => q.sku.replace(/[#-]/g, '').toUpperCase() === targetSku);
      return exists
        ? prev.map(q => (q.sku.replace(/[#-]/g, '').toUpperCase() === targetSku ? updatedObj : q))
        : [updatedObj, ...prev];
    });

    if (updatedObj) {
      if (isSupabaseConfigured && supabase) {
        try {
          const dbQr = mapQrToDb(updatedObj);
          await supabase.from('qrs').upsert(dbQr, { onConflict: 'sku' });
        } catch (e) {
          console.warn('Supabase qr error:', e);
        }
      }
      syncServer('UPDATE_QR', updatedObj);
    }
    return updatedObj;
  };

  // 2.1 ACTUALIZAR / EDITAR DATOS DEL TITULAR DE UN QR
  const updateQrHolder = async (sku, updatedHolderData) => {
    const targetSku = (sku || '').replace(/[#-]/g, '').toUpperCase();
    let updatedObj = null;

    setQrList(prev => {
      return prev.map(q => {
        if (q.sku.replace(/[#-]/g, '').toUpperCase() === targetSku) {
          updatedObj = {
            ...q,
            holder: {
              ...q.holder,
              ...updatedHolderData
            }
          };
          return updatedObj;
        }
        return q;
      });
    });

    if (updatedObj) {
      if (isSupabaseConfigured && supabase) {
        try {
          const dbQr = mapQrToDb(updatedObj);
          await supabase.from('qrs').upsert(dbQr, { onConflict: 'sku' });
        } catch (e) {
          console.warn('Supabase qr update error:', e);
        }
      }
      syncServer('UPDATE_QR', updatedObj);
    }

    return updatedObj;
  };

  // 2.2 DESVINCULAR / BORRAR DATOS DEL CLIENTE DE UN QR (DEVUELVE A STOCK)
  const unlinkClientFromQr = async (sku) => {
    const targetSku = (sku || '').replace(/[#-]/g, '').toUpperCase();
    let updatedObj = null;

    setQrList(prev => {
      return prev.map(q => {
        if (q.sku.replace(/[#-]/g, '').toUpperCase() === targetSku) {
          const preservedPrinted = q.isPrinted ? { isPrinted: true, printedAt: q.printedAt || new Date().toISOString() } : null;
          updatedObj = {
            ...q,
            status: 'inactive',
            activatedAt: null,
            holder: preservedPrinted
          };
          return updatedObj;
        }
        return q;
      });
    });

    if (updatedObj) {
      if (isSupabaseConfigured && supabase) {
        try {
          const dbQr = mapQrToDb(updatedObj);
          await supabase.from('qrs').upsert(dbQr, { onConflict: 'sku' });
        } catch (e) {
          console.warn('Supabase unlink client error:', e);
        }
      }
      syncServer('UPDATE_QR', updatedObj);
    }

    return updatedObj;
  };

  // 3. ENVIAR REPORTE
  const submitReport = async ({ reason, details, sku }) => {
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const targetSku = sku || activeSku;

    let locationData = {
      lat: 10.4850,
      lng: -66.8900,
      address: "Coordenadas vía reporte ciudadano"
    };

    try {
      const geo = await getDeviceLocation();
      locationData = { lat: geo.lat, lng: geo.lng, address: geo.address };
    } catch {
      // Ignorar
    }

    const newReport = {
      id: `rep-${Date.now()}`,
      folio: `#REP-${randomNum}-SEG`,
      sku: targetSku,
      reason: reason || "Incidente en vía reportado",
      details: details || "Sin observaciones adicionales proporcionadas.",
      status: "nuevo",
      createdAt: new Date().toISOString(),
      location: locationData
    };

    setReports(prev => [newReport, ...prev]);

    if (isSupabaseConfigured && supabase) {
      try {
        const dbRep = mapReportToDb(newReport);
        await supabase.from('reports').upsert(dbRep);
      } catch (err) {
        console.error("Error enviando reporte a Supabase:", err);
      }
    }

    syncServer('NEW_REPORT', newReport);
    return newReport;
  };

  // 4. GENERACIÓN DE QRS POR LOTE (BATCH GENERATOR BLINDADO)
  const createBatchQrs = async (count = 10, prefix = 'EV', vehicleCategory = 'Auto', batchDescription = '') => {
    const newItems = [];
    const existingSkus = new Set(qrList.map(q => q.sku.toUpperCase()));

    // Consultar todos los SKUs reales en Supabase para evitar colisiones o sobrescrituras
    if (isSupabaseConfigured && supabase) {
      const dbSkus = await fetchAllSkusFromSupabase();
      dbSkus.forEach(s => existingSkus.add(s));
    }

    const cleanPrefix = (prefix || 'EV').replace(/[#-]/g, '').toUpperCase();
    const nowIso = new Date().toISOString();
    const batchId = `LOTE-${String(Date.now()).slice(-6)}`;
    const cleanDescription = (batchDescription || '').trim();

    let seqCounter = 1;

    for (let i = 1; i <= count; i++) {
      let candidateSku = '';
      if (cleanPrefix === 'EV' || cleanPrefix === 'EV2026') {
        let attempts = 0;
        do {
          const rand = Math.floor(1000 + Math.random() * 9000);
          candidateSku = `EV${rand}VE`;
          attempts++;
          if (attempts > 5000) {
            const rand6 = Math.floor(100000 + Math.random() * 900000);
            candidateSku = `EV${rand6}VE`;
          }
        } while (existingSkus.has(candidateSku.toUpperCase()));
      } else {
        candidateSku = `${cleanPrefix}${String(seqCounter).padStart(4, '0')}`;
        while (existingSkus.has(candidateSku.toUpperCase())) {
          seqCounter++;
          candidateSku = `${cleanPrefix}${String(seqCounter).padStart(4, '0')}`;
        }
      }

      existingSkus.add(candidateSku.toUpperCase());

      newItems.push({
        sku: candidateSku,
        status: 'inactive',
        category: vehicleCategory,
        holder: null,
        activatedAt: null,
        createdAt: nowIso,
        batchId,
        batchDescription: cleanDescription,
        scansCount: 0,
        lastLocation: null,
        isPrinted: false,
        printedAt: null
      });
    }

    setQrList(prev => [...newItems, ...prev]);

    if (isSupabaseConfigured && supabase && newItems.length > 0) {
      const dbQrs = newItems.map(mapQrToDb);
      for (let i = 0; i < dbQrs.length; i += 200) {
        const chunk = dbQrs.slice(i, i + 200);
        try {
          const { error } = await supabase.from('qrs').upsert(chunk, { onConflict: 'sku' });
          if (error) console.error('Error guardando bloque en Supabase:', error);
        } catch (err) {
          console.error('Error guardando lote en Supabase:', err);
        }
      }
    }

    return newItems;
  };

  const updateEmergencyStatus = (id, newStatus, unit = null) => {
    setEmergencies(prev => prev.map(emg => {
      if (emg.id === id) {
        const updatedNotes = [...emg.notes];
        if (newStatus === 'en_camino' && unit) {
          updatedNotes.unshift({ time: "Justo ahora", text: `Unidad despachada: ${unit}` });
        } else if (newStatus === 'resuelto') {
          updatedNotes.unshift({ time: "Justo ahora", text: `Emergencia finalizada con éxito y marcada como resuelta.` });
        }
        const updated = {
          ...emg,
          status: newStatus,
          dispatchedUnit: unit || emg.dispatchedUnit,
          notes: updatedNotes
        };

        if (isSupabaseConfigured && supabase) {
          try {
            const dbEmg = mapEmergencyToDb(updated);
            supabase.from('emergencies').upsert(dbEmg).then(null, e => console.warn('Supabase emg status error:', e));
          } catch {}
        }

        syncServer('UPDATE_EMERGENCY', updated);
        return updated;
      }
      return emg;
    }));

    setUnreadAlert(prev => {
      if (prev && prev.id === id) {
        return null;
      }
      return prev;
    });
  };

  const addEmergencyNote = (id, text) => {
    setEmergencies(prev => prev.map(emg => {
      if (emg.id === id) {
        const updated = {
          ...emg,
          notes: [{ time: "Justo ahora", text }, ...emg.notes]
        };
        syncServer('UPDATE_EMERGENCY', updated);
        return updated;
      }
      return emg;
    }));
  };

  const sendEmergencyChatMessage = (id, text = '', sender = 'central', senderName = '', media = null) => {
    if (!id) return;
    const cleanText = (text || '').trim();
    if (!cleanText && !media?.imageUrl && !media?.audioUrl) return;

    const newMsg = {
      id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      sender, // 'central' | 'usuario'
      senderName: senderName || (sender === 'central' ? 'Central de Monitoreo 24/7' : 'Conductor / Titular'),
      text: cleanText,
      imageUrl: media?.imageUrl || null,
      audioUrl: media?.audioUrl || null,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      createdAt: new Date().toISOString()
    };

    setEmergencies(prev => prev.map(emg => {
      if (emg.id === id) {
        const existingNotes = Array.isArray(emg.notes) ? emg.notes : [];
        const updatedNotes = [...existingNotes, newMsg];
        const updated = {
          ...emg,
          notes: updatedNotes
        };

        if (isSupabaseConfigured && supabase) {
          try {
            const dbEmg = mapEmergencyToDb(updated);
            supabase.from('emergencies').upsert(dbEmg).then(null, e => console.warn('Supabase chat error:', e));
          } catch {}
        }

        syncServer('UPDATE_EMERGENCY', updated);
        return updated;
      }
      return emg;
    }));

    setUnreadAlert(prev => (prev && prev.id === id ? null : prev));
    playChatAudio();
  };

  const emitTypingStatus = (emergencyId, sender = 'central', isTyping = true) => {
    if (!emergencyId) return;
    if (sbChannelRef.current) {
      try {
        sbChannelRef.current.send({
          type: 'broadcast',
          event: 'typing',
          payload: { emergencyId, sender, isTyping }
        });
      } catch {}
    }
    syncServer('TYPING_STATUS', { emergencyId, sender, isTyping });
  };

  const submitEmergencyRating = (emergencyId, stars, comment = '') => {
    if (!emergencyId || !stars) return;
    const ratingData = {
      stars: Number(stars),
      comment: String(comment || '').trim(),
      ratedAt: new Date().toISOString()
    };

    setEmergencies(prev => prev.map(emg => {
      if (emg.id === emergencyId) {
        const existingNotes = Array.isArray(emg.notes) ? emg.notes : [];
        const ratingNote = {
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          text: `⭐ Usuario calificó la atención con ${ratingData.stars}/5 estrellas${ratingData.comment ? `: "${ratingData.comment}"` : ''}`
        };
        const updated = {
          ...emg,
          location: { ...(emg.location || {}), rating: ratingData },
          notes: [ratingNote, ...existingNotes]
        };

        if (isSupabaseConfigured && supabase) {
          try {
            const dbEmg = mapEmergencyToDb(updated);
            supabase.from('emergencies').upsert(dbEmg).then(null, e => console.warn('Supabase rating error:', e));
          } catch {}
        }

        syncServer('UPDATE_EMERGENCY', updated);
        return updated;
      }
      return emg;
    }));
  };

  const deleteEmergency = (id) => {
    setEmergencies(prev => prev.filter(emg => emg.id !== id));
    syncServer('DELETE_EMERGENCY', { id });
  };

  const clearResolvedEmergencies = () => {
    setEmergencies(prev => prev.filter(emg => emg.status !== 'resuelto'));
    syncServer('CLEAR_RESOLVED', {});
  };

  const updateReportStatus = (id, newStatus) => {
    setReports(prev => prev.map(rep => {
      if (rep.id === id) {
        return { ...rep, status: newStatus };
      }
      return rep;
    }));
  };

  const generateNewQr = async (customSku = null, category = 'Auto') => {
    let sku = '';
    const existingSkus = new Set(qrList.map(q => q.sku.toUpperCase()));

    if (customSku && customSku.trim()) {
      sku = customSku.replace(/[#-]/g, '').trim().toUpperCase();
      if (existingSkus.has(sku)) {
        return null;
      }
    } else {
      // Formato oficial de sticker: EV + 4 dígitos + VE (ej. EV3362VE)
      do {
        const rand = Math.floor(1000 + Math.random() * 9000);
        sku = `EV${rand}VE`;
      } while (existingSkus.has(sku));
    }

    const newQr = {
      sku,
      status: 'inactive',
      category: category || 'Auto',
      holder: null,
      activatedAt: null,
      createdAt: new Date().toISOString(),
      scansCount: 0,
      lastLocation: null,
      isPrinted: false,
      printedAt: null
    };

    setQrList(prev => {
      if (prev.some(q => q.sku.toUpperCase() === newQr.sku.toUpperCase())) {
        return prev;
      }
      return [newQr, ...prev];
    });

    if (isSupabaseConfigured && supabase) {
      try {
        const dbQr = mapQrToDb(newQr);
        await supabase.from('qrs').upsert(dbQr, { onConflict: 'sku' });
      } catch (err) {
        console.error("Error guardando QR en Supabase:", err);
      }
    }

    syncServer('UPDATE_QR', newQr);
    return newQr;
  };

  // Limpiar / Desvincular QR para devolverlo a estado "En Stock (Sin Llenar)"
  const resetQr = async (sku) => {
    const cleanSku = (sku || '').replace(/[#-]/g, '').toUpperCase();
    let updated = null;
    setQrList(prev => prev.map(q => {
      if (q.sku.toUpperCase() === cleanSku) {
        updated = {
          ...q,
          status: 'inactive',
          holder: null,
          activatedAt: null,
          scansCount: 0,
          lastLocation: null
        };
        return updated;
      }
      return q;
    }));

    if (updated) {
      if (isSupabaseConfigured && supabase) {
        try {
          const dbQr = mapQrToDb(updated);
          await supabase.from('qrs').upsert(dbQr, { onConflict: 'sku' });
        } catch (err) {
          console.error("Error reseteando QR en Supabase:", err);
        }
      }
      syncServer('UPDATE_QR', updated);
    }
    return updated;
  };

  // Eliminar QR permanentemente del sistema y de la base de datos
  const deleteQr = async (sku) => {
    const cleanSku = (sku || '').replace(/[#-]/g, '').toUpperCase();
    setQrList(prev => prev.filter(q => q.sku.toUpperCase() !== cleanSku));

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('qrs').delete().eq('sku', cleanSku);
      } catch (err) {
        console.error("Error eliminando QR en Supabase:", err);
      }
    }
    syncServer('DELETE_QR', { sku: cleanSku });
  };

  const loginAdmin = (password) => {
    if (password === '12345') {
      setIsAdminAuthenticated(true);
      localStorage.setItem('ev_admin_auth', 'true');
      return true;
    }
    return false;
  };

  const logoutAdmin = () => {
    setIsAdminAuthenticated(false);
    localStorage.removeItem('ev_admin_auth');
  };

  // CONTROL DE ESTADO DE IMPRESIÓN (Separación de lotes para imprenta)
  const markQrsAsPrinted = (skus = []) => {
    if (!skus || skus.length === 0) return;
    const now = new Date().toISOString();
    const map = getPrintedSkusMap();
    const skuSet = new Set(skus.map(s => (s || '').replace(/[#-]/g, '').toUpperCase()));
    skuSet.forEach(s => {
      map[s] = now;
    });
    savePrintedSkusMap(map);

    setQrList(prev => prev.map(q => {
      const clean = (q.sku || '').replace(/[#-]/g, '').toUpperCase();
      if (skuSet.has(clean)) {
        return { ...q, isPrinted: true, printedAt: now };
      }
      return q;
    }));

    // Sincronizar en tiempo real con Supabase para que todas las computadoras lo vean
    if (isSupabaseConfigured && supabase) {
      skuSet.forEach(async (cleanSku) => {
        try {
          const item = qrList.find(q => q.sku.toUpperCase() === cleanSku);
          const dbItem = mapQrToDb({ ...(item || { sku: cleanSku }), isPrinted: true, printedAt: now });
          await supabase.from('qrs').update({ holder: dbItem?.holder || null }).eq('sku', cleanSku);
        } catch (err) {
          console.warn(`Error actualizando estado impreso de ${cleanSku} en Supabase:`, err);
        }
      });
    }
  };

  const markQrsAsPending = (skus = []) => {
    if (!skus || skus.length === 0) return;
    const map = getPrintedSkusMap();
    const skuSet = new Set(skus.map(s => (s || '').replace(/[#-]/g, '').toUpperCase()));
    skuSet.forEach(s => {
      delete map[s];
    });
    savePrintedSkusMap(map);

    setQrList(prev => prev.map(q => {
      const clean = (q.sku || '').replace(/[#-]/g, '').toUpperCase();
      if (skuSet.has(clean)) {
        return { ...q, isPrinted: false, printedAt: null };
      }
      return q;
    }));

    // Sincronizar en tiempo real con Supabase
    if (isSupabaseConfigured && supabase) {
      skuSet.forEach(async (cleanSku) => {
        try {
          const item = qrList.find(q => q.sku.toUpperCase() === cleanSku);
          const dbItem = mapQrToDb({ ...(item || { sku: cleanSku }), isPrinted: false, printedAt: null });
          const holderData = dbItem?.holder ? { ...dbItem.holder } : {};
          delete holderData.isPrinted;
          delete holderData.printedAt;
          const finalHolder = Object.keys(holderData).length > 0 ? holderData : null;
          await supabase.from('qrs').update({ holder: finalHolder }).eq('sku', cleanSku);
        } catch (err) {
          console.warn(`Error restableciendo pendiente de ${cleanSku} en Supabase:`, err);
        }
      });
    }
  };

  const toggleQrPrinted = (sku) => {
    const clean = (sku || '').replace(/[#-]/g, '').toUpperCase();
    const map = getPrintedSkusMap();
    const isCurrentlyPrinted = Boolean(map[clean]);
    const now = new Date().toISOString();

    if (isCurrentlyPrinted) {
      delete map[clean];
    } else {
      map[clean] = now;
    }
    savePrintedSkusMap(map);

    setQrList(prev => prev.map(q => {
      if ((q.sku || '').replace(/[#-]/g, '').toUpperCase() === clean) {
        return {
          ...q,
          isPrinted: !isCurrentlyPrinted,
          printedAt: !isCurrentlyPrinted ? now : null
        };
      }
      return q;
    }));

    // Sincronizar en tiempo real con Supabase
    if (isSupabaseConfigured && supabase) {
      (async () => {
        try {
          const item = qrList.find(q => q.sku.toUpperCase() === clean);
          const dbItem = mapQrToDb({
            ...(item || { sku: clean }),
            isPrinted: !isCurrentlyPrinted,
            printedAt: !isCurrentlyPrinted ? now : null
          });
          const holderData = dbItem?.holder ? { ...dbItem.holder } : {};
          if (isCurrentlyPrinted) {
            delete holderData.isPrinted;
            delete holderData.printedAt;
          }
          const finalHolder = Object.keys(holderData).length > 0 ? holderData : null;
          await supabase.from('qrs').update({ holder: finalHolder }).eq('sku', clean);
        } catch (err) {
          console.warn(`Error alternando estado de ${clean} en Supabase:`, err);
        }
      })();
    }
  };

  const clearAllData = () => {
    localStorage.removeItem('ev_emergencies');
    localStorage.removeItem('ev_reports');
    localStorage.removeItem('ev_qr_list');
    localStorage.removeItem('ev_printed_skus');
    setEmergencies([]);
    setReports([]);
    setQrList([]);
    setUnreadAlert(null);
  };

  return (
    <AppContext.Provider
      value={{
        qrList,
        emergencies,
        reports,
        activeSku,
        setActiveSku,
        currentQr,
        soundEnabled,
        setSoundEnabled,
        unreadAlert,
        setUnreadAlert,
        isAdminAuthenticated,
        adminUsername,
        adminPassword,
        updateAdminCredentials,
        loginAdmin,
        logoutAdmin,
        triggerSos,
        verifyQrBySku,
        activateQr,
        updateQrHolder,
        unlinkClientFromQr,
        submitReport,
        createBatchQrs,
        updateEmergencyStatus,
        addEmergencyNote,
        sendEmergencyChatMessage,
        typingByEmergency,
        emitTypingStatus,
        submitEmergencyRating,
        playChatAudio,
        updateReportStatus,
        generateNewQr,
        clearAllData,
        deleteEmergency,
        clearResolvedEmergencies,
        isSupabaseConfigured,
        resetQr,
        deleteQr,
        markQrsAsPrinted,
        markQrsAsPending,
        toggleQrPrinted
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
