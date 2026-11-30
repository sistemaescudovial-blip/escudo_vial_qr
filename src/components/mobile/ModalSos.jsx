import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { getDeviceLocation } from '../../utils/geoUtils';
import { compressImageFile, createVoiceRecorder } from '../../utils/mediaUtils';
import MobileLiveMap from './MobileLiveMap';
import confetti from 'canvas-confetti';
import { 
  ShieldAlert, 
  User, 
  Users, 
  Check, 
  RefreshCw, 
  Send, 
  Truck, 
  MapPin, 
  AlertTriangle, 
  CheckCircle, 
  Radio, 
  Navigation, 
  Clock, 
  Phone, 
  MessageSquare,
  ArrowLeft,
  ChevronRight,
  Shield,
  Camera,
  Mic,
  Share2,
  Image as ImageIcon,
  X,
  Loader2,
  Star
} from 'lucide-react';

function playIncomingChatSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch {
    // Ignorar si el navegador bloquea audio automático
  }
}

export default function ModalSos({ isOpen, onClose, initialMode = 'prompt' }) {
  const { 
    activeSku, 
    currentQr, 
    triggerSos, 
    emergencies, 
    currentLocation,
    sendEmergencyChatMessage,
    typingByEmergency,
    submitEmergencyRating
  } = useApp();

  const [selectedRole, setSelectedRole] = useState('titular');
  const [isSending, setIsSending] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [confirmedEmergency, setConfirmedEmergency] = useState(null);
  const [detectedGeo, setDetectedGeo] = useState(null);
  const [activeTab, setActiveTab] = useState('auxilio'); // 'auxilio' | 'chat'
  const [chatMessage, setChatMessage] = useState('');
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState(null);
  
  // Estados para foto y nota de voz
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [isSendingLocation, setIsSendingLocation] = useState(false);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const recorderRef = useRef(null);
  const timerIntervalRef = useRef(null);
  const fileInputRef = useRef(null);
  const chatScrollRef = useRef(null);
  const chatInputRef = useRef(null);
  const prevNotesCountRef = useRef(0);

  // Obtener en tiempo real la emergencia activa vinculada a este folio o SKU
  const existingActiveEmg = (emergencies || []).find(e => 
    (confirmedEmergency?.id && e.id === confirmedEmergency.id) ||
    (confirmedEmergency?.folio && e.folio === confirmedEmergency.folio) ||
    (e.sku?.toUpperCase() === (activeSku || '').toUpperCase() && e.status !== 'resuelto')
  );
  const recentResolvedEmg = (emergencies || []).find(e =>
    e.sku?.toUpperCase() === (activeSku || '').toUpperCase() &&
    e.status === 'resuelto' &&
    !e.location?.rating &&
    (Date.now() - new Date(e.createdAt || 0).getTime() < 2 * 60 * 60 * 1000)
  );
  const liveEmergency = existingActiveEmg || confirmedEmergency || (initialMode === 'auxilio' ? recentResolvedEmg : null);

  const hasActiveEmergency = Boolean(
    (existingActiveEmg && existingActiveEmg.status !== 'resuelto') ||
    (confirmedEmergency && confirmedEmergency.status !== 'resuelto')
  );
  
  // La vista de tracking/chat solo se muestra si ya fue confirmada en este flujo o se abrió expresamente como chat
  const showTrackingView = isConfirmed;

  // Filtrar notas válidas y no vacías
  const validNotes = (liveEmergency?.notes || []).filter(
    n => n && ((typeof n.text === 'string' && n.text.trim().length > 0) || n.imageUrl || n.audioUrl)
  );

  // Contar mensajes del chat para badge
  const chatMessagesCount = validNotes.filter(n => n.sender === 'central' || n.sender === 'usuario').length;

  // Auto-scroll al final del chat y sonido suave cuando responde la Central
  useEffect(() => {
    if (validNotes.length > prevNotesCountRef.current && prevNotesCountRef.current > 0) {
      const latestMsg = validNotes[validNotes.length - 1];
      if (latestMsg?.sender === 'central') {
        playIncomingChatSound();
      }
    }
    prevNotesCountRef.current = validNotes.length;

    if (activeTab === 'chat' && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [validNotes.length, activeTab]);

  // Al abrir el modal, capturar GPS y mostrar vista correspondiente (sin reiniciar al recibir mensajes)
  useEffect(() => {
    if (isOpen) {
      setSelectedRole('titular');
      setIsSending(false);
      prevNotesCountRef.current = validNotes.length;

      if (initialMode === 'chat') {
        setIsConfirmed(true);
        setActiveTab('chat');
        if (existingActiveEmg) {
          setConfirmedEmergency(existingActiveEmg);
        }
      } else if (initialMode === 'auxilio') {
        setIsConfirmed(true);
        setActiveTab('auxilio');
        if (existingActiveEmg) {
          setConfirmedEmergency(existingActiveEmg);
        }
      } else {
        // Al tocar el botón central S.O.S en reposo: SIEMPRE se muestra la selección de titular o tercero
        setIsConfirmed(false);
        setActiveTab('auxilio');
        if (existingActiveEmg) {
          setConfirmedEmergency(existingActiveEmg);
        }
      }

      setChatMessage('');
      setIsRecording(false);
      setRecordingSeconds(0);

      // Detección silenciosa de GPS
      getDeviceLocation()
        .then((geo) => {
          if (geo) setDetectedGeo(geo);
        })
        .catch(() => {});
    }
  }, [isOpen, initialMode]);

  // Mantener sincronizada la referencia de emergencia si aparece después sin reiniciar la pestaña
  useEffect(() => {
    if (isOpen && existingActiveEmg && !confirmedEmergency) {
      setConfirmedEmergency(existingActiveEmg);
    }
  }, [isOpen, existingActiveEmg, confirmedEmergency]);

  if (!isOpen) return null;

  // Confirmar y despachar de inmediato al tocar cualquier opción
  const handleConfirm = async (role) => {
    if (isSending) return;
    setIsSending(true);

    const safeRole = role || selectedRole || 'titular';
    const tempFolio = `#SOS-${Math.floor(1000 + Math.random() * 9000)}-CRT`;

    // Obtener las mejores coordenadas disponibles inmediatamente
    let coordsToUse = detectedGeo || currentLocation;
    if (!coordsToUse) {
      try {
        coordsToUse = await Promise.race([
          getDeviceLocation(),
          new Promise(r => setTimeout(r, 600))
        ]);
        if (coordsToUse) setDetectedGeo(coordsToUse);
      } catch {}
    }

    const finalAddress = coordsToUse?.address || 'Ubicación satelital transmitida en vivo a la Central';

    // 1. Mostrar pantalla de espera con la dirección real exacta
    setConfirmedEmergency({
      folio: tempFolio,
      location: { 
        address: finalAddress,
        lat: coordsToUse?.lat,
        lng: coordsToUse?.lng
      }
    });
    setIsConfirmed(true);

    // 2. Disparar confeti inmediatamente
    try {
      if (typeof confetti === 'function') {
        confetti({
          particleCount: 90,
          spread: 80,
          origin: { y: 0.55 },
          zIndex: 999999
        });
      }
    } catch {
      // Ignorar si confetti falla
    }

    // 3. Despachar a la central (Supabase + Torre de Control) con la misma ubicación real
    try {
      const emergency = await triggerSos({
        sku: activeSku,
        cedula: currentQr?.holder?.cedula || 'V-00.000.000',
        phone: currentQr?.holder?.phone || 'Sin número',
        reporterType: safeRole,
        detectedCoords: coordsToUse
      });

      if (emergency) {
        setConfirmedEmergency(emergency);
      }
    } catch (err) {
      console.error('Error al despachar alerta S.O.S:', err);
    } finally {
      setIsSending(false);
      // Salir de esta pantalla y volver al inicio para ver el botón en Azul Eléctrico y los confetis
      setTimeout(() => {
        setIsConfirmed(false);
        onClose();
      }, 400);
    }
  };

  const handleSendMessage = (textToSend) => {
    const targetText = textToSend || chatMessage;
    if (!targetText || !targetText.trim() || !liveEmergency?.id) return;
    const senderName = currentQr?.holder?.name || (selectedRole === 'titular' ? 'Conductor Titular' : 'Testigo en Vía');
    sendEmergencyChatMessage(liveEmergency.id, targetText.trim(), 'usuario', senderName);
    if (!textToSend) {
      setChatMessage('');
      setTimeout(() => chatInputRef.current?.focus(), 10);
    }
  };

  // Enviar ubicación GPS actual dentro del chat
  const handleSendGpsLocation = async () => {
    if (isSendingLocation || !liveEmergency?.id) return;
    setIsSendingLocation(true);
    try {
      const geo = await Promise.race([
        getDeviceLocation(),
        new Promise((resolve) => setTimeout(() => resolve(null), 4500))
      ]);
      const best = geo || detectedGeo || liveEmergency?.location || currentLocation;
      const lat = best?.lat || 10.4880;
      const lng = best?.lng || -66.8792;
      const addr = best?.address || 'Ubicación GPS en vivo';
      const mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
      const senderName = currentQr?.holder?.name || (selectedRole === 'titular' ? 'Conductor Titular' : 'Testigo en Vía');
      sendEmergencyChatMessage(
        liveEmergency.id,
        `📍 Mi ubicación actual: ${addr}\n${mapsUrl}`,
        'usuario',
        senderName
      );
    } finally {
      setIsSendingLocation(false);
    }
  };

  // Manejo de Nota de Voz
  const handleStartRecording = async () => {
    try {
      const rec = await createVoiceRecorder();
      recorderRef.current = rec;
      setIsRecording(true);
      setRecordingSeconds(0);
      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds(prev => prev + 1);
      }, 1000);
    } catch (err) {
      alert(err.message || 'No se pudo acceder al micrófono para la nota de voz');
    }
  };

  const handleStopRecordingAndSend = async () => {
    if (!recorderRef.current) return;
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    setIsRecording(false);
    try {
      setIsUploadingMedia(true);
      const audioDataUrl = await recorderRef.current.stop();
      recorderRef.current = null;
      const senderName = currentQr?.holder?.name || (selectedRole === 'titular' ? 'Conductor Titular' : 'Testigo en Vía');
      sendEmergencyChatMessage(
        liveEmergency.id, 
        'Nota de voz enviada', 
        'usuario', 
        senderName, 
        { audioUrl: audioDataUrl }
      );
    } catch (err) {
      console.warn('Error al guardar audio:', err);
    } finally {
      setIsUploadingMedia(false);
      setRecordingSeconds(0);
    }
  };

  const handleCancelRecording = () => {
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    if (recorderRef.current) {
      recorderRef.current.cancel();
      recorderRef.current = null;
    }
    setIsRecording(false);
    setRecordingSeconds(0);
  };

  // Manejo de Fotos desde Cámara o Galería
  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !liveEmergency?.id) return;
    try {
      setIsUploadingMedia(true);
      const compressedDataUrl = await compressImageFile(file, 800, 800, 0.7);
      const senderName = currentQr?.holder?.name || (selectedRole === 'titular' ? 'Conductor Titular' : 'Testigo en Vía');
      sendEmergencyChatMessage(
        liveEmergency.id, 
        'Foto de la emergencia adjuntada', 
        'usuario', 
        senderName, 
        { imageUrl: compressedDataUrl }
      );
    } catch (err) {
      alert('Error procesando la imagen. Intenta nuevamente.');
    } finally {
      setIsUploadingMedia(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    setIsConfirmed(false);
    onClose();
  };

  const lat = liveEmergency?.location?.lat || confirmedEmergency?.location?.lat || currentLocation?.lat || 10.4880;
  const lng = liveEmergency?.location?.lng || confirmedEmergency?.location?.lng || currentLocation?.lng || -66.8792;
  const emergencyContactObj = currentQr?.holder?.emergencyContacts?.[0];
  const rawContactPhone = emergencyContactObj?.phone || currentQr?.holder?.emergencyContactPhone || '';
  const emergencyContactName = emergencyContactObj?.name || currentQr?.holder?.emergencyContactName || 'Contacto de Emergencia';
  const cleanDigits = rawContactPhone.replace(/\D/g, '');
  const formattedWaPhone = cleanDigits.startsWith('04') && cleanDigits.length === 11
    ? `58${cleanDigits.slice(1)}`
    : cleanDigits;

  // Enlace para compartir en WhatsApp directamente con el Contacto de Emergencia del titular
  const shareMessageText = `*Aviso de Emergencia - Escudo Vial 24/7*
Hola${emergencyContactName && emergencyContactName !== 'Contacto de Emergencia' ? ` ${emergencyContactName}` : ''}, tuve un percance con mi vehículo (${currentQr?.holder?.vehicle || 'Vehículo'} ${currentQr?.holder?.plate || ''}). Ya la Central de Monitoreo está coordinando la asistencia.

*Folio de Asistencia:* ${liveEmergency?.folio || confirmedEmergency?.folio || '#SOS-VENEZUELA'}
*Ubicación actual:* ${liveEmergency?.location?.address || confirmedEmergency?.location?.address || 'Ubicación transmitida en vivo'}
*Mapa GPS:* https://www.google.com/maps?q=${lat},${lng}
*Estado:* ${liveEmergency?.status === 'en_camino' ? '¡Unidad de Auxilio Vial en Ruta hacia mi posición!' : 'En proceso de coordinación 24/7'}`;

  const whatsappShareUrl = formattedWaPhone
    ? `https://wa.me/${formattedWaPhone}?text=${encodeURIComponent(shareMessageText)}`
    : `https://wa.me/?text=${encodeURIComponent(shareMessageText)}`;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSending) handleClose();
      }}
    >
      <div 
        className="bg-white rounded-2xl p-4 sm:p-5 w-full max-w-sm sm:max-w-md flex flex-col items-center shadow-2xl relative border border-slate-200 max-h-[92dvh] overflow-hidden animate-in zoom-in-95 duration-200"
      >
        {/* Botón Cerrar X Superior */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-3.5 right-3.5 z-30 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-all cursor-pointer shadow-2xs"
          title="Cerrar ventana"
        >
          <X className="w-4 h-4" />
        </button>
        {!showTrackingView ? (
          /* ======================================================== */
          /* PASO DIRECTO: SELECCIÓN DE QUIÉN REPORTA (TITULAR DEFAULT) */
          /* ======================================================== */
          <div className="w-full flex flex-col items-center text-center overflow-y-auto">
            {/* Ícono de Alerta de Emergencia */}
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-[#E53838] flex items-center justify-center mb-2 shadow-inner border border-rose-100">
              <ShieldAlert className="w-8 h-8 text-[#E53838]" />
            </div>

            <h3 className="text-slate-900 font-extrabold text-[20px] tracking-tight leading-tight uppercase mb-1">
              ¿Quién está reportando?
            </h3>
            <p className="text-slate-600 text-[12px] leading-snug mb-4">
              Selecciona para despachar de inmediato la asistencia vial a tu ubicación:
            </p>

            <div className="flex flex-col gap-3 w-full">
              {/* Opción 1: Soy el Titular */}
              <button
                type="button"
                onClick={() => setSelectedRole('titular')}
                disabled={isSending}
                className={`w-full p-3.5 rounded-2xl flex items-center gap-3 text-left transition-all active:scale-[0.98] cursor-pointer shadow-sm relative border-2 ${
                  selectedRole === 'titular'
                    ? 'border-[#4B2C84] bg-purple-50 ring-2 ring-purple-200/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-[#4B2C84] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <User className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-slate-900 text-[14px]">Soy el titular</span>
                    <span className="bg-purple-100 text-[#4B2C84] text-[9.5px] font-black uppercase px-1.5 py-0.5 rounded-md tracking-wider">
                      Predeterminado
                    </span>
                  </div>
                  <div className="text-slate-500 text-[11.5px] leading-tight mt-0.5">
                    La póliza o vehículo me pertenece
                  </div>
                </div>
                {selectedRole === 'titular' && (
                  <div className="w-6 h-6 rounded-full bg-[#4B2C84] text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Check className="w-4 h-4" />
                  </div>
                )}
              </button>

              {/* Opción 2: Soy un Tercero / Testigo */}
              <button
                type="button"
                onClick={() => setSelectedRole('tercero')}
                disabled={isSending}
                className={`w-full p-3.5 rounded-2xl flex items-center gap-3 text-left transition-all active:scale-[0.98] cursor-pointer shadow-sm border-2 ${
                  selectedRole === 'tercero'
                    ? 'border-[#4B2C84] bg-purple-50 ring-2 ring-purple-200/60'
                    : 'border-slate-200 bg-white hover:bg-purple-50/50'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-purple-100 text-[#4B2C84] flex items-center justify-center shrink-0">
                  <Users className="w-6 h-6 text-[#4B2C84]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-slate-900 text-[14px]">Soy un tercero / testigo</div>
                  <div className="text-slate-500 text-[11.5px] leading-tight mt-0.5">
                    Acompañante, testigo o socorrista en la vía
                  </div>
                </div>
                {selectedRole === 'tercero' && (
                  <div className="w-6 h-6 rounded-full bg-[#00A896] text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Check className="w-4 h-4" />
                  </div>
                )}
              </button>
            </div>

            {/* Botón Principal de Envío Inmediato */}
            <button
              type="button"
              disabled={isSending}
              onClick={() => handleConfirm(selectedRole)}
              className="w-full mt-4 bg-rose-600 hover:bg-rose-700 hover:brightness-110 py-3.5 rounded-2xl text-white font-extrabold text-[13.5px] uppercase tracking-wider active:scale-95 transition-all shadow-lg shadow-rose-500/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSending ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  <span>TRANSMITIENDO A LA CENTRAL...</span>
                </>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  <span>ENVIAR ALERTA AHORA (S.O.S)</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isSending}
              onClick={handleClose}
              className="mt-3 text-slate-400 hover:text-slate-600 text-[12px] font-semibold cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        ) : (
          /* ======================================================== */
          /* PANTALLA EN VIVO: VISTA ÚNICA DE SEGUIMIENTO O CHAT */
          /* ======================================================== */
          <div className="w-full flex flex-col items-center h-full max-h-[85vh]">
            {/* VISTA 1: ESTADO DEL AUXILIO (GRÚA EN CAMINO / RADAR) */}
            {activeTab === 'auxilio' ? (
              <div className="w-full flex flex-col items-center overflow-y-auto pr-0.5 text-center">
                {liveEmergency?.status === 'en_camino' ? (
                  /* ¡UNIDAD EN CAMINO - VISTA LIMPIA Y DIRECTA! */
                  <>
                    <div className="relative flex items-center justify-center my-2">
                      <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#00A896] via-teal-500 to-emerald-400 text-white flex items-center justify-center shadow-xl shadow-teal-500/30 border-2 border-white">
                        <Truck className="w-9 h-9 text-white" />
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 text-[10.5px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider mb-1 border border-emerald-200">
                      <span>¡Unidad en Ruta hacia ti!</span>
                    </div>

                    <h3 className="text-slate-900 font-black text-[20px] tracking-tight uppercase leading-tight">
                      ¡Auxilio Vial en Camino!
                    </h3>
                    <p className="text-slate-600 text-[12px] leading-snug mt-1 mb-2">
                      La Torre de Control ha coordinado y despachado la unidad para brindarte asistencia inmediata.
                    </p>

                    {/* Línea de Progreso Activa Bien Definida */}
                    <div className="w-full max-w-xs mx-auto py-3 px-2">
                      <div className="relative flex items-center justify-between">
                        {/* Línea conectora de fondo */}
                        <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-1 bg-emerald-200 z-0" />
                        
                        {/* Paso 1: Registrada */}
                        <div className="relative z-10 flex flex-col items-center">
                          <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm border-2 border-white">
                            <Check className="w-5 h-5 stroke-[2.5]" />
                          </div>
                          <span className="text-[11px] font-extrabold text-emerald-800 mt-1.5">Registrada</span>
                        </div>

                        {/* Paso 2: Asignada */}
                        <div className="relative z-10 flex flex-col items-center">
                          <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-sm border-2 border-white">
                            <Check className="w-5 h-5 stroke-[2.5]" />
                          </div>
                          <span className="text-[11px] font-extrabold text-emerald-800 mt-1.5">Asignada</span>
                        </div>

                        {/* Paso 3: En Ruta */}
                        <div className="relative z-10 flex flex-col items-center">
                          <div className="w-9 h-9 rounded-full bg-[#00A896] text-white flex items-center justify-center shadow-md shadow-teal-500/30 border-2 border-white animate-pulse">
                            <Truck className="w-5 h-5" />
                          </div>
                          <span className="text-[11px] font-black text-teal-900 mt-1.5">En Ruta</span>
                        </div>
                      </div>
                    </div>

                    {/* Mapa en vivo de ubicación */}
                    <div className="w-full my-2">
                      <MobileLiveMap activeIncident={liveEmergency} compact={true} />
                    </div>

                    {/* Botón Destacado: Chat con la Central */}
                    <button
                      type="button"
                      onClick={() => setActiveTab('chat')}
                      className="w-full mt-3 bg-[#4B2C84] hover:bg-[#3d236b] text-white p-3.5 rounded-2xl flex items-center justify-between shadow-md active:scale-98 transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-3 text-left">
                        <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-teal-300">
                          <MessageSquare className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="font-extrabold text-sm block">Chat con la Central 24/7</span>
                          <span className="text-[11px] text-purple-200 font-medium">Fotos, notas de voz y mensajes en vivo</span>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-white/80" />
                    </button>

                    {/* Notificar al Contacto de Emergencia por WhatsApp */}
                    <a
                      href={whatsappShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full mt-2 bg-[#25D366] hover:bg-[#20bd5a] text-white p-2.5 rounded-2xl flex items-center justify-center gap-2 shadow-sm font-extrabold text-xs transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>
                        {formattedWaPhone
                          ? `Avisar a ${emergencyContactName} (WhatsApp)`
                          : 'Avisar a Contacto de Emergencia'}
                      </span>
                    </a>
                  </>
                ) : liveEmergency?.status === 'resuelto' ? (
                  /* CASO RESUELTO + ENCUESTA DE 5 ESTRELLAS */
                  <>
                    <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center my-2 border border-emerald-200 shadow-sm">
                      <CheckCircle className="w-8 h-8 text-emerald-600" />
                    </div>
                    <h3 className="text-slate-900 font-extrabold text-[19px] tracking-tight uppercase leading-tight">
                      ¡Asistencia Finalizada!
                    </h3>
                    <p className="text-slate-600 text-[12px] leading-snug mt-1 mb-3">
                      Tu auxilio vial ha sido marcado como resuelto por la Torre de Control.
                    </p>

                    {liveEmergency?.location?.rating || ratingSubmitted ? (
                      <div className="w-full bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center">
                        <div className="flex items-center justify-center gap-1 mb-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-5 h-5 ${
                                s <= (liveEmergency?.location?.rating?.stars || ratingStars)
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-slate-300'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-xs font-extrabold text-emerald-800">
                          ¡Gracias por calificar nuestro servicio!
                        </p>
                        <button
                          type="button"
                          onClick={handleClose}
                          className="mt-3 w-full bg-[#4B2C84] text-white font-bold text-xs py-2.5 rounded-xl cursor-pointer"
                        >
                          Cerrar
                        </button>
                      </div>
                    ) : (
                      <div className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-center">
                        <p className="text-xs font-extrabold text-slate-800 mb-2">
                          ¿Cómo calificarías la atención recibida?
                        </p>
                        <div className="flex items-center justify-center gap-2 mb-3">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setRatingStars(star)}
                              className="p-1 cursor-pointer transition-transform active:scale-90"
                            >
                              <Star
                                className={`w-7 h-7 ${
                                  star <= ratingStars
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-slate-300'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={ratingComment}
                          onChange={(e) => setRatingComment(e.target.value)}
                          placeholder="Comentario opcional (ej. rápido y amable)..."
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 mb-2.5 focus:outline-none focus:border-[#4B2C84]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            submitEmergencyRating(liveEmergency.id, ratingStars, ratingComment);
                            setRatingSubmitted(true);
                          }}
                          className="w-full bg-[#16A085] hover:bg-[#138d75] text-white font-extrabold text-xs py-2.5 rounded-xl shadow-sm cursor-pointer transition-colors"
                        >
                          Enviar Calificación ({ratingStars}/5 ⭐)
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  /* ESPERANDO EN TORRE DE CONTROL (Radar) */
                  <>
                    <div className="relative flex items-center justify-center my-2">
                      <div className="relative w-16 h-16 rounded-2xl bg-[#4B2C84] text-white flex items-center justify-center shadow-lg shadow-[#4B2C84]/25 border-2 border-white">
                        <Radio className="w-8 h-8 text-white animate-spin" style={{ animationDuration: '4s' }} />
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1.5 bg-purple-50 text-[#4B2C84] text-[10px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider mb-1 border border-purple-200">
                      <span>Transmisión en Vivo a Torre 24/7</span>
                    </div>

                    <h3 className="text-slate-900 font-black text-[19px] tracking-tight uppercase leading-tight">
                      ¡Alerta en Monitoreo!
                    </h3>
                    <p className="text-slate-600 text-[12px] leading-snug mt-1 mb-2">
                      La Torre de Control 24/7 recibió tu señal. Un operador está coordinando la unidad más cercana.
                    </p>

                    {/* Mapa en vivo de ubicación */}
                    <div className="w-full my-2">
                      <MobileLiveMap activeIncident={liveEmergency} compact={true} />
                    </div>

                    {/* Compartir por WhatsApp mientras espera */}
                    <a
                      href={whatsappShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full mt-2 bg-[#25D366] hover:bg-[#20bd5a] text-white p-2.5 rounded-2xl flex items-center justify-center gap-2 shadow-sm font-extrabold text-xs"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Avisar a Familiares por WhatsApp</span>
                    </a>

                    {/* Botón de Chat mientras espera */}
                    <button
                      type="button"
                      onClick={() => setActiveTab('chat')}
                      className="w-full mt-2 bg-[#4B2C84] hover:bg-[#3d236b] text-white p-3 rounded-2xl flex items-center justify-between shadow-md active:scale-98 transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 text-left">
                        <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-teal-300">
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="font-black text-xs block">Escribir a la Central</span>
                          <span className="text-[10px] text-teal-300 font-semibold">Envía fotos o notas de voz</span>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-white/80" />
                    </button>
                  </>
                )}

                {/* Botones adicionales solo si aún no está la grúa en camino */}
                {liveEmergency?.status !== 'en_camino' && (
                  <>
                    <a
                      href="tel:02129010911"
                      className="w-full mt-3 bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl font-bold text-[12px] uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all"
                    >
                      <Phone className="w-4 h-4 text-emerald-400" />
                      <span>Llamar Central Directo (0212-9010911)</span>
                    </a>

                    <button
                      type="button"
                      onClick={handleClose}
                      className="w-full mt-2 bg-[#00A896] hover:bg-[#008677] text-white py-3 rounded-xl font-bold text-[12.5px] uppercase tracking-wider shadow-sm cursor-pointer active:scale-95 transition-all"
                    >
                      MANTENER EN ESPERA
                    </button>
                  </>
                )}
              </div>
            ) : (
              /* VISTA 2: PANTALLA COMPLETA DE CHAT PROFESIONAL CON FOTOS Y NOTAS DE VOZ */
              <div className="w-full flex-1 flex flex-col justify-between overflow-hidden bg-slate-50/80 rounded-2xl border border-slate-200 text-left">
                
                {/* Cabecera del Chat */}
                <div className="bg-[#4B2C84] text-white pl-3.5 pr-12 py-2.5 flex items-center justify-between shadow-xs shrink-0">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('auxilio')}
                      className="p-1 hover:bg-white/10 rounded-lg transition-colors cursor-pointer text-white/90 hover:text-white"
                      title="Volver a estado de grúa"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-teal-300">
                      <Shield className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black tracking-wide leading-tight">
                        Central de Monitoreo 24/7
                      </h4>
                      <p className={`text-[10px] flex items-center gap-1 font-semibold leading-none mt-0.5 ${
                        typingByEmergency?.[liveEmergency?.id] ? 'text-amber-300 animate-pulse' : 'text-emerald-300'
                      }`}>
                        {typingByEmergency?.[liveEmergency?.id] ? 'Central escribiendo...' : 'Operador Alpha en línea'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <a
                      href="tel:02129010911"
                      className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors"
                      title="Llamar directo a la Central"
                    >
                      <Phone className="w-3.5 h-3.5" />
                    </a>
                    <span className="text-[10px] font-black bg-white/15 px-2 py-0.5 rounded-md text-white">
                      {liveEmergency?.folio || '#SOS-VENEZUELA'}
                    </span>
                  </div>
                </div>

                {/* Área de Mensajes con Fotos y Notas de Voz */}
                <div 
                  ref={chatScrollRef}
                  className="flex-1 p-3 overflow-y-auto space-y-2.5 max-h-[54dvh] min-h-[220px]"
                >
                  {validNotes.length === 0 ? (
                    <div className="text-center text-slate-400 text-xs py-8 italic flex flex-col items-center gap-2">
                      <MessageSquare className="w-8 h-8 text-slate-300" />
                      <span>Canal seguro abierto. Envía un mensaje, foto de la avería o nota de voz.</span>
                    </div>
                  ) : (
                    validNotes.map((msg, idx) => {
                      const isUser = msg.sender === 'usuario';
                      const isExplicitCentral = msg.sender === 'central';
                      const isSystem = !msg.sender && (
                        msg.text?.includes('Alerta S.O.S') || 
                        msg.text?.includes('Unidad despachada') || 
                        msg.text?.includes('marcada como resuelta')
                      );
                      const isCentral = isExplicitCentral || (!isUser && !isSystem);

                      // Evento de Sistema (Píldora Centrada)
                      if (isSystem) {
                        return (
                          <div key={msg.id || idx} className="text-center my-1.5">
                            <span className="bg-slate-200/90 text-slate-600 text-[10px] px-2.5 py-1 rounded-full inline-block font-semibold shadow-2xs">
                              {msg.text}
                            </span>
                          </div>
                        );
                      }

                      // Mensaje del Conductor (Derecha)
                      if (isUser) {
                        const hasCentralReplyAfter = validNotes.slice(idx + 1).some(m => m.sender === 'central');
                        const isReadByCentral = hasCentralReplyAfter || liveEmergency?.status === 'en_camino' || liveEmergency?.status === 'resuelto';
                        const mapsMatch = msg.text?.match(/https:\/\/www\.google\.com\/maps\?q=[^\s]+/);
                        const displayBody = mapsMatch ? msg.text.replace(mapsMatch[0], '').trim() : msg.text;

                        return (
                          <div key={msg.id || idx} className="flex flex-col items-end">
                            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl rounded-tr-xs px-3.5 py-2 max-w-[85%] shadow-xs text-xs leading-relaxed font-medium">
                              {displayBody && <div>{displayBody}</div>}

                              {mapsMatch && (
                                <a
                                  href={mapsMatch[0]}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-1.5 inline-flex items-center gap-1 bg-white/20 hover:bg-white/30 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors"
                                >
                                  <MapPin className="w-3 h-3" />
                                  <span>Ver en Google Maps</span>
                                </a>
                              )}

                              {/* Foto Adjunta */}
                              {msg.imageUrl && (
                                <div className="mt-1.5 cursor-pointer" onClick={() => setPreviewPhotoUrl(msg.imageUrl)}>
                                  <img 
                                    src={msg.imageUrl} 
                                    alt="Foto en vía" 
                                    className="rounded-xl max-h-44 w-auto object-cover border border-white/20 shadow-xs hover:opacity-95 transition-opacity"
                                  />
                                </div>
                              )}

                              {/* Nota de Voz */}
                              {msg.audioUrl && (
                                <div className="mt-1.5 pt-1 border-t border-white/20">
                                  <audio controls src={msg.audioUrl} className="h-8 max-w-[190px]" />
                                </div>
                              )}
                            </div>
                            <span className="text-[9.5px] text-slate-400 font-semibold mt-0.5 px-1">
                              {msg.time || 'Ahora'} •{' '}
                              <span className={isReadByCentral ? 'text-[#00A896] font-bold' : ''}>
                                {isReadByCentral ? '✓✓ Leído' : '✓ Enviado'}
                              </span>
                            </span>
                          </div>
                        );
                      }

                      // Mensaje de la Central (Izquierda)
                      return (
                        <div key={msg.id || idx} className="flex flex-col items-start">
                          <div className="flex items-center gap-1 text-[9.5px] text-slate-900 font-extrabold mb-0.5 px-1">
                            <Shield className="w-3 h-3 text-slate-900" />
                            <span>Central 24/7 • {msg.time || 'Ahora'}</span>
                          </div>
                          <div className="bg-white text-slate-900 border border-slate-200 rounded-2xl rounded-tl-xs px-3.5 py-2 max-w-[85%] shadow-xs text-xs leading-relaxed font-medium">
                            {msg.text && <div>{msg.text}</div>}

                            {/* Foto Adjunta de la Central */}
                            {msg.imageUrl && (
                              <div className="mt-1.5 cursor-pointer" onClick={() => setPreviewPhotoUrl(msg.imageUrl)}>
                                <img 
                                  src={msg.imageUrl} 
                                  alt="Foto central" 
                                  className="rounded-xl max-h-44 w-auto object-cover border border-slate-200 shadow-xs hover:opacity-95 transition-opacity"
                                />
                              </div>
                            )}

                            {/* Nota de Voz de la Central */}
                            {msg.audioUrl && (
                              <div className="mt-1.5 pt-1 border-t border-slate-100">
                                <audio controls src={msg.audioUrl} className="h-8 max-w-[190px]" />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Barra de Respuestas Rápidas */}
                <div className="bg-white/90 border-t border-slate-200 p-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                  {[
                    'Estoy orillado a la derecha',
                    '⚠️ Zona peligrosa / poca luz',
                    'Intermitentes encendidas',
                    'Ya veo llegar la grúa',
                    '¿Cuánto tiempo estimado?'
                  ].map((chip, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSendMessage(chip)}
                      className="bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-teal-300 text-slate-700 text-[11px] px-2.5 py-1 rounded-xl whitespace-nowrap font-medium transition-all shadow-2xs active:scale-95 cursor-pointer shrink-0"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {/* NOVEDAD 2: Caja de Redacción con Soporte para Fotos y Notas de Voz */}
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="bg-white p-2 border-t border-slate-200 flex items-center gap-1.5 shrink-0"
                >
                  {/* Input de archivo oculto para fotos */}
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    accept="image/*" 
                    className="hidden" 
                    onChange={handleImageFileChange} 
                  />

                  {/* Botón de Cámara para enviar Foto */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingMedia || isRecording}
                    className="text-slate-500 hover:text-blue-600 p-2 rounded-xl transition-all cursor-pointer active:scale-95 disabled:opacity-40"
                    title="Tomar o adjuntar foto del choque o falla"
                  >
                    <Camera className="w-5 h-5" />
                  </button>

                  {/* Botón GPS para enviar ubicación actual */}
                  <button
                    type="button"
                    onClick={handleSendGpsLocation}
                    disabled={isSendingLocation || isUploadingMedia || isRecording}
                    className="text-slate-500 hover:text-emerald-600 p-2 rounded-xl transition-all cursor-pointer active:scale-95 disabled:opacity-40"
                    title="Enviar mi ubicación GPS actual"
                  >
                    {isSendingLocation ? <Loader2 className="w-4 h-4 animate-spin text-emerald-600" /> : <MapPin className="w-5 h-5" />}
                  </button>

                  {/* Estado de Grabación de Audio */}
                  {isRecording ? (
                    <div className="flex-1 flex items-center justify-between bg-rose-50 border border-rose-200 rounded-xl px-3 py-1.5">
                      <div className="flex items-center gap-2">
                        
                        <span className="text-xs font-bold text-rose-700 ">
                          00:{recordingSeconds < 10 ? `0${recordingSeconds}` : recordingSeconds} Grabando...
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={handleCancelRecording}
                          className="text-slate-500 hover:text-slate-700 px-2 py-1 text-xs font-bold cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleStopRecordingAndSend}
                          className="bg-rose-600 text-white px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 shadow-sm cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Enviar</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Campo de Texto */}
                      <input 
                        ref={chatInputRef}
                        type="text"
                        value={chatMessage}
                        onChange={(e) => setChatMessage(e.target.value)}
                        placeholder={isUploadingMedia ? "Subiendo archivo..." : "Escribe a la central..."}
                        disabled={isUploadingMedia}
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#4B2C84] focus:bg-white transition-all"
                      />

                      {/* Botón de Micrófono para Nota de Voz */}
                      <button
                        type="button"
                        onClick={handleStartRecording}
                        disabled={isUploadingMedia}
                        className="text-slate-500 hover:text-rose-600 p-2 rounded-xl transition-all cursor-pointer active:scale-95 disabled:opacity-40"
                        title="Grabar nota de voz"
                      >
                        <Mic className="w-5 h-5" />
                      </button>

                      {/* Botón Enviar Texto */}
                      <button
                        type="submit"
                        disabled={!chatMessage.trim() || isUploadingMedia}
                        className="bg-[#00A896] hover:bg-[#008677] disabled:opacity-40 text-white p-2.5 rounded-xl transition-all cursor-pointer shadow-md active:scale-95"
                        title="Enviar mensaje"
                      >
                        {isUploadingMedia ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      </button>
                    </>
                  )}
                </form>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Lightbox Visor de Foto a Pantalla Completa */}
      {previewPhotoUrl && (
        <div 
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 bg-black/95 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setPreviewPhotoUrl(null)}
        >
          <div 
            className="relative max-w-sm sm:max-w-md max-h-[90vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewPhotoUrl(null)}
              className="absolute -top-11 right-0 bg-white/20 text-white rounded-full p-2 hover:bg-white/30 transition-all cursor-pointer"
              title="Cerrar visor"
            >
              <X className="w-5 h-5" />
            </button>

            <img 
              src={previewPhotoUrl} 
              alt="Foto ampliada" 
              className="max-h-[80vh] max-w-[92vw] object-contain rounded-2xl shadow-2xl border border-white/20"
            />
          </div>
        </div>
      )}
    </div>
  );
}
