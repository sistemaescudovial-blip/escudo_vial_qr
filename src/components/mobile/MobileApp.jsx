import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import MobileHeader from './MobileHeader';
import SosHero from './SosHero';
import ActionCards from './ActionCards';
import BottomNav from './BottomNav';
import { Truck, Radio, ChevronRight, MessageSquare, Star, ShieldAlert, Loader2 } from 'lucide-react';

import ModalActivarQr from './ModalActivarQr';
import ModalReportar from './ModalReportar';
import ModalSos from './ModalSos';
import ModalTelemedicina from './ModalTelemedicina';
import ModalSofia from './ModalSofia';
import ModalAfiliacion from './ModalAfiliacion';
import MobileLiveMap from './MobileLiveMap';

export default function MobileApp({ showSimulatorBar = false }) {
  const { sku: routeSku } = useParams();
  const { activeSku, setActiveSku, qrList, currentQr: contextQr, emergencies, verifyQrBySku } = useApp();

  // Estados de modales
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isSosModalOpen, setIsSosModalOpen] = useState(false);
  const [sosModalMode, setSosModalMode] = useState('prompt');
  const [seenCentralCount, setSeenCentralCount] = useState(0);
  const [isTelemedicinaModalOpen, setIsTelemedicinaModalOpen] = useState(false);
  const [isSofiaModalOpen, setIsSofiaModalOpen] = useState(false);
  const [isAfiliacionModalOpen, setIsAfiliacionModalOpen] = useState(false);

  // SKU prioritario: Si viene por URL /v/:sku o del contexto
  const effectiveSku = (routeSku || activeSku || '').replace(/[#-]/g, '').toUpperCase();
  const matchedQr = effectiveSku ? qrList.find(q => q.sku.toUpperCase() === effectiveSku) : null;

  const [verifiedRecord, setVerifiedRecord] = useState(null);
  const [qrVerificationStatus, setQrVerificationStatus] = useState(matchedQr ? 'valid' : 'checking');

  useEffect(() => {
    let cancelled = false;
    if (!effectiveSku) {
      setQrVerificationStatus('invalid');
      setVerifiedRecord(null);
      return;
    }
    if (matchedQr) {
      setVerifiedRecord(matchedQr);
      setQrVerificationStatus('valid');
      return;
    }

    setQrVerificationStatus('checking');
    verifyQrBySku(effectiveSku).then(found => {
      if (cancelled) return;
      if (found) {
        setVerifiedRecord(found);
        setQrVerificationStatus('valid');
      } else {
        setVerifiedRecord(null);
        setQrVerificationStatus('invalid');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [effectiveSku, matchedQr, verifyQrBySku]);

  const currentQr = matchedQr || verifiedRecord || (contextQr?.sku?.toUpperCase() === effectiveSku ? contextQr : null);
  const isQrValid = qrVerificationStatus === 'valid' && Boolean(currentQr);
  const isQrAnnulled = isQrValid && currentQr?.status === 'anulado';
  const isQrActive = isQrValid && !isQrAnnulled && currentQr?.status === 'active';
  const cleanSku = effectiveSku;

  // Detectar incidente activo en curso para este sticker
  const activeIncident = (emergencies || []).find(e => 
    e.sku?.toUpperCase() === effectiveSku.toUpperCase() && e.status !== 'resuelto'
  );

  // Detectar auxilio recién finalizado sin calificar (últimas 2 horas)
  const recentUnratedResolved = !activeIncident
    ? (emergencies || []).find(e =>
        e.sku?.toUpperCase() === effectiveSku.toUpperCase() &&
        e.status === 'resuelto' &&
        !e.location?.rating &&
        (Date.now() - new Date(e.createdAt || 0).getTime() < 2 * 60 * 60 * 1000)
      )
    : null;

  // Contar mensajes recibidos de la Central para mostrar globito de no leídos
  const centralMessagesCount = (activeIncident?.notes || []).filter(n => n?.sender === 'central').length;
  const unreadCentralCount = Math.max(0, centralMessagesCount - seenCentralCount);

  useEffect(() => {
    if (isSosModalOpen && sosModalMode === 'chat' && centralMessagesCount > seenCentralCount) {
      setSeenCentralCount(centralMessagesCount);
    }
  }, [isSosModalOpen, sosModalMode, centralMessagesCount, seenCentralCount]);

  return (
    <div className="w-full min-h-[100dvh] bg-[#F8FAFC] text-slate-800 font-sans flex flex-col relative antialiased selection:bg-blue-600 selection:text-white">
      {/* Barra de simulación solo si se solicita explícitamente en modo demo */}
      {showSimulatorBar && (
        <div className="w-full bg-white border-b border-slate-200 px-3 py-1 flex items-center justify-between text-xs text-slate-700 z-50">
          <span className="text-[11px] text-blue-600 font-semibold truncate">QR: {cleanSku}</span>
          <select 
            value={activeSku}
            onChange={(e) => setActiveSku(e.target.value)}
            className="bg-slate-50 text-slate-800 text-[11px] rounded-lg px-2 py-0.5 border border-slate-200"
          >
            {qrList.map(q => {
              const itemCleanSku = q.sku.replace(/[#-]/g, '').toUpperCase();
              return (
                <option key={q.sku} value={q.sku}>
                  {itemCleanSku} ({q.status === 'active' ? 'Activo' : 'Sin activar'})
                </option>
              );
            })}
          </select>
        </div>
      )}

      {/* Header Institucional Fijo Superior */}
      <MobileHeader onOpenReportModal={() => {
        if (!isQrValid || isQrAnnulled) return;
        if (!isQrActive) {
          setIsQrModalOpen(true);
        } else {
          setIsReportModalOpen(true);
        }
      }} />

      {/* Contenedor Principal de la App */}
      <main className="flex-1 flex flex-col relative w-full pt-16 pb-36">
        <div className="flex flex-col w-full px-4 space-y-4 max-w-md mx-auto relative">
          
          {/* ESTADO 0: VERIFICANDO AUTENTICIDAD DEL CÓDIGO QR */}
          {qrVerificationStatus === 'checking' ? (
            <div className="flex flex-col items-center justify-center text-center mt-16 py-10 px-6 bg-white rounded-3xl border border-slate-200 shadow-xs">
              <Loader2 className="w-10 h-10 text-blue-600 animate-spin mb-3" />
              <h2 className="text-slate-900 font-bold text-base">Verificando Sticker Oficial...</h2>
              <p className="text-slate-500 text-xs mt-1">
                Validando código <span className="font-mono font-bold text-slate-700">{cleanSku || '—'}</span> en la base de datos de Escudo Vial.
              </p>
            </div>
          ) : !isQrValid ? (
            /* ESTADO BLOQUEADO: CÓDIGO QR NO REGISTRADO / INVENTADO */
            <div className="flex flex-col items-center text-center mt-8 p-6 bg-white rounded-3xl border border-rose-200 shadow-sm animate-in fade-in zoom-in-95 duration-200">
              <div className="w-20 h-20 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200 mb-4">
                <ShieldAlert className="w-10 h-10" />
              </div>

              <span className="bg-rose-100 text-rose-800 text-[10px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider mb-2">
                ACCESO DENEGADO
              </span>

              <h2 className="text-slate-900 font-extrabold text-xl tracking-tight">
                Código QR No Válido
              </h2>

              <p className="text-slate-600 text-xs leading-relaxed mt-2 max-w-xs">
                El código <span className="font-mono font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">{cleanSku || 'INGRESADO'}</span> no ha sido emitido ni registrado oficialmente desde el Panel de Control de Escudo Vial.
              </p>

              <div className="w-full mt-5 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-left text-[11px] text-slate-600 space-y-1">
                <p className="font-bold text-slate-800">🔒 Seguridad Blindada:</p>
                <p>Solo los stickers oficiales generados por el administrador pueden vincularse o activar alertas de emergencia S.O.S.</p>
              </div>
            </div>
          ) : isQrAnnulled ? (
            /* ESTADO ANULADO: STICKER INHABILITADO */
            <div className="flex flex-col items-center text-center mt-8 p-6 bg-white rounded-3xl border border-amber-200 shadow-sm animate-in fade-in zoom-in-95 duration-200">
              <div className="w-20 h-20 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200 mb-4">
                <ShieldAlert className="w-10 h-10" />
              </div>

              <span className="bg-amber-100 text-amber-800 text-[10px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider mb-2">
                STICKER ANULADO
              </span>

              <h2 className="text-slate-900 font-extrabold text-xl tracking-tight">
                Comuníquese con Escudo Vial
              </h2>

              <p className="text-slate-600 text-xs leading-relaxed mt-2 max-w-xs">
                El código <span className="font-mono font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded">{cleanSku}</span> se encuentra anulado y no puede ser vinculado ni utilizado. Por favor, comuníquese con Escudo Vial.
              </p>
            </div>
          ) : !isQrActive ? (
            <div className="flex flex-col items-center text-center mt-3 animate-in fade-in zoom-in-95 duration-200">
              {/* Ícono de Escaneo / Activación */}
              <div className="relative flex items-center justify-center w-24 h-24 my-3">
                <div className="w-20 h-20 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-xs border border-blue-100">
                  <span className="material-symbols-outlined text-[42px]">
                    qr_code_scanner
                  </span>
                </div>
              </div>

              {/* Badge del SKU */}
              <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-800 px-3 py-1 rounded-full text-xs font-semibold tracking-wider my-1.5">
                
                <span>STICKER DISPONIBLE: {cleanSku}</span>
              </div>

              <h2 className="text-slate-900 font-bold text-xl tracking-tight leading-tight mt-1">
                ¡Bienvenido a Escudo Vial!
              </h2>
              <p className="text-slate-500 text-xs font-medium leading-relaxed max-w-xs mt-2">
                Has escaneado un sticker oficial. Para habilitar tu <strong>botón de auxilio S.O.S satelital</strong> y cobertura 24/7, registra tu ficha médica y de emergencia a continuación:
              </p>

              {/* Botón Principal de Vinculación */}
              <button
                type="button"
                onClick={() => setIsQrModalOpen(true)}
                className="mt-5 w-full bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold text-sm py-3.5 px-6 rounded-xl flex items-center justify-center gap-2 uppercase tracking-wider shadow-sm shadow-blue-500/20 transition-all cursor-pointer group"
              >
                <span className="material-symbols-outlined text-[20px]">
                  verified_user
                </span>
                <span>VINCULAR Y ACTIVAR AHORA</span>
              </button>

              {/* Sección de Servicios Bloqueados */}
              <div className="w-full mt-5 bg-white rounded-2xl p-4 border border-slate-200/90 text-left shadow-xs">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-2.5">
                  SERVICIOS PENDIENTES POR ACTIVAR
                </span>

                <div className="space-y-2 text-xs">
                  <div 
                    onClick={() => setIsQrModalOpen(true)}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 hover:bg-slate-100/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-slate-400 text-[18px]">lock</span>
                      <span className="font-medium text-slate-700">Botón de Pánico S.O.S Satelital</span>
                    </div>
                    <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-medium">Bloqueado</span>
                  </div>

                  <div 
                    onClick={() => setIsQrModalOpen(true)}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 hover:bg-slate-100/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-slate-400 text-[18px]">lock</span>
                      <span className="font-medium text-slate-700">Triage de Ambulancia y Grúa 24/7</span>
                    </div>
                    <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-medium">Bloqueado</span>
                  </div>

                  <div 
                    onClick={() => setIsQrModalOpen(true)}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 hover:bg-slate-100/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-slate-400 text-[18px]">lock</span>
                      <span className="font-medium text-slate-700">Contacto Familiar y Ficha Médica</span>
                    </div>
                    <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-medium">Bloqueado</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ESTADO 2: STICKER ACTIVO / PROTEGIDO */
            <>
              {/* Badge superior: exclusivamente el identificador del sticker */}
              <div className="flex items-center justify-center gap-2 bg-white px-5 py-2 rounded-full border border-purple-100 shadow-xs mx-auto w-fit">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="text-[13px] font-black text-[#4B2C84] tracking-widest uppercase">
                  {cleanSku}
                </span>
              </div>

              {/* Banner para calificar auxilio recién finalizado */}
              {!activeIncident && recentUnratedResolved && (
                <div
                  onClick={() => {
                    setSosModalMode('auxilio');
                    setIsSosModalOpen(true);
                  }}
                  className="w-full bg-amber-50 border border-amber-200 p-3 rounded-2xl shadow-xs flex items-center justify-between cursor-pointer transition-all active:scale-[0.99] animate-in fade-in"
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <div className="w-9 h-9 rounded-xl bg-amber-400 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Star className="w-5 h-5 fill-white" />
                    </div>
                    <div>
                      <span className="font-bold text-slate-900 text-[12.5px] block">
                        ¡Auxilio {recentUnratedResolved.folio} finalizado!
                      </span>
                      <span className="text-[11px] text-amber-800 font-semibold">
                        Toca aquí para calificar tu atención ⭐
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-amber-700 shrink-0" />
                </div>
              )}

              {/* Banner de Auxilio Activo en Tiempo Real - Al hacer clic abre el estado del auxilio */}
              {activeIncident && (
                <div 
                  onClick={() => {
                    setSosModalMode('auxilio');
                    setIsSosModalOpen(true);
                  }}
                  className="w-full bg-white border border-purple-200/90 p-3.5 rounded-2xl shadow-xs flex items-center justify-between cursor-pointer transition-all active:scale-[0.99] group animate-in fade-in relative hover:border-[#4B2C84]/40"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs ${
                      activeIncident.status === 'en_camino' 
                        ? 'bg-[#00A896]' 
                        : 'bg-[#4B2C84]'
                    }`}>
                      {activeIncident.status === 'en_camino' ? (
                        <Truck className="w-5 h-5" />
                      ) : (
                        <MessageSquare className="w-5 h-5 animate-pulse" />
                      )}
                    </div>
                    <div className="text-left min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 text-[13px] tracking-tight">
                          {activeIncident.status === 'en_camino' ? '¡Unidad en Camino!' : 'Alerta S.O.S Activa'}
                        </span>
                        <span className="text-[10px] bg-purple-50 text-[#4B2C84] font-semibold px-2 py-0.5 rounded-md whitespace-nowrap border border-purple-200">
                          {activeIncident.folio}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 font-medium truncate max-w-[180px] sm:max-w-xs">
                        {activeIncident.status === 'en_camino' 
                          ? `Despachado: ${activeIncident.dispatchedUnit || 'Unidad de Auxilio'}` 
                          : 'Torre 24/7 coordinando asistencia'}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSeenCentralCount(centralMessagesCount);
                      setSosModalMode('chat');
                      setIsSosModalOpen(true);
                    }}
                    className="relative flex items-center gap-1 bg-[#4B2C84] hover:bg-[#3d236b] text-white px-3 py-1.5 rounded-xl text-xs font-semibold shadow-xs shrink-0 ml-2 transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Chat</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                    {unreadCentralCount > 0 && (
                      <span className="absolute -top-2 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow-sm border-2 border-white animate-bounce">
                        {unreadCentralCount}
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* Botón de Pánico Central S.O.S - Dinámico según estado */}
              <SosHero 
                activeIncident={activeIncident}
                onOpenSosModal={(mode = 'prompt') => {
                  setSosModalMode(mode);
                  setIsSosModalOpen(true);
                }} 
              />

              {/* Tarjetas de Asistencia y QR */}
              <ActionCards 
                onOpenTelemedicinaModal={() => setIsTelemedicinaModalOpen(true)}
                onOpenQrModal={() => setIsQrModalOpen(true)}
                onOpenReportModal={() => setIsReportModalOpen(true)}
              />


              {/* Mapa GPS en Vivo (Gratuito con Leaflet / OpenStreetMap) */}
              <div className="w-full pb-24">
                <MobileLiveMap activeIncident={activeIncident} />
              </div>
            </>
          )}
        </div>
      </main>

      {/* Barra Inferior de Navegación Flotante */}
      {isQrActive && (
        <BottomNav 
          onOpenAfiliacionModal={() => setIsAfiliacionModalOpen(true)}
          onOpenSosModal={() => {
            setSosModalMode('prompt');
            setIsSosModalOpen(true);
          }}
          onOpenSofiaModal={() => setIsSofiaModalOpen(true)}
        />
      )}

      {/* Modales Interactivos (Solo si el QR es válido y oficial) */}
      {isQrValid && !isQrAnnulled && (
        <ModalActivarQr 
          isOpen={isQrModalOpen} 
          onClose={() => setIsQrModalOpen(false)} 
          targetSku={cleanSku}
        />
      )}

      <ModalReportar 
        isOpen={isReportModalOpen} 
        onClose={() => setIsReportModalOpen(false)} 
      />

      <ModalSos 
        isOpen={isSosModalOpen} 
        onClose={() => setIsSosModalOpen(false)} 
        initialMode={sosModalMode}
      />

      <ModalTelemedicina 
        isOpen={isTelemedicinaModalOpen} 
        onClose={() => setIsTelemedicinaModalOpen(false)} 
      />

      <ModalSofia 
        isOpen={isSofiaModalOpen} 
        onClose={() => setIsSofiaModalOpen(false)} 
      />

      <ModalAfiliacion 
        isOpen={isAfiliacionModalOpen} 
        onClose={() => setIsAfiliacionModalOpen(false)} 
      />
    </div>
  );
}
