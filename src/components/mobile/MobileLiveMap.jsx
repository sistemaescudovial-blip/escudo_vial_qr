import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Crosshair, Layers, Loader2 } from 'lucide-react';
import { getDeviceLocation } from '../../utils/geoUtils';

const STREET_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const SATELLITE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

export default function MobileLiveMap({ activeIncident = null, compact = false }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const markerRef = useRef(null);

  const [coords, setCoords] = useState(() => ({
    lat: activeIncident?.location?.lat || 10.4880,
    lng: activeIncident?.location?.lng || -66.8792,
    address: activeIncident?.location?.address || 'Detectando tu ubicación GPS...',
  }));
  const [isLocating, setIsLocating] = useState(false);
  const [isSatellite, setIsSatellite] = useState(false);

  const refreshLocation = async () => {
    setIsLocating(true);
    try {
      const geo = await getDeviceLocation();
      if (geo?.lat && geo?.lng) {
        setCoords({
          lat: geo.lat,
          lng: geo.lng,
          address: geo.address || `${geo.lat.toFixed(5)}, ${geo.lng.toFixed(5)}`,
        });
      }
    } catch {
      // Mantener última ubicación disponible
    } finally {
      setIsLocating(false);
    }
  };

  // Actualizar si cambia el incidente activo
  useEffect(() => {
    if (activeIncident?.location?.lat && activeIncident?.location?.lng) {
      setCoords({
        lat: activeIncident.location.lat,
        lng: activeIncident.location.lng,
        address: activeIncident.location.address || coords.address,
      });
    } else {
      refreshLocation();
    }
  }, [activeIncident?.location?.lat, activeIncident?.location?.lng]);

  // Inicializar mapa Leaflet
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [coords.lat, coords.lng],
      zoom: 16,
      zoomControl: false,
      attributionControl: false,
    });

    const tile = L.tileLayer(STREET_URL, { subdomains: 'abc', maxZoom: 19 }).addTo(map);
    tileRef.current = tile;

    const pinColor = activeIncident?.status === 'en_camino'
      ? '#00A896'
      : activeIncident
        ? '#E53838'
        : '#4B2C84';

    const customIcon = L.divIcon({
      className: 'ev-mobile-pin',
      html: `
        <div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;">
          <span style="position:absolute;width:28px;height:28px;border-radius:9999px;background:${pinColor};opacity:0.28;animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
          <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:${pinColor};border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span>
        </div>
      `,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([coords.lat, coords.lng], { icon: customIcon }).addTo(map);
    markerRef.current = marker;
    mapRef.current = map;

    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      tileRef.current = null;
    };
  }, []);

  // Actualizar posición del pin y centro cuando cambian coordenadas
  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      mapRef.current.setView([coords.lat, coords.lng], 16, { animate: true });
      markerRef.current.setLatLng([coords.lat, coords.lng]);
    }
  }, [coords.lat, coords.lng]);

  // Cambiar capa Calles / Satélite
  useEffect(() => {
    if (!mapRef.current) return;
    if (tileRef.current) {
      mapRef.current.removeLayer(tileRef.current);
    }
    const nextUrl = isSatellite ? SATELLITE_URL : STREET_URL;
    const nextOpts = isSatellite ? { maxZoom: 18 } : { subdomains: 'abc', maxZoom: 19 };
    tileRef.current = L.tileLayer(nextUrl, nextOpts).addTo(mapRef.current);
  }, [isSatellite]);

  const statusLabel = activeIncident?.status === 'en_camino'
    ? 'Unidad en ruta hacia tu ubicación'
    : activeIncident
      ? 'Transmitiendo GPS a la Central'
      : 'Tu ubicación GPS en vivo';

  return (
    <div className="w-full bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden text-left">
      {/* Cabecera */}
      <div className="px-3.5 py-2.5 flex items-center justify-between border-b border-slate-100 bg-slate-50/70">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0 ${
            activeIncident?.status === 'en_camino'
              ? 'bg-[#00A896]'
              : activeIncident
                ? 'bg-[#E53838]'
                : 'bg-[#4B2C84]'
          }`}>
            <MapPin className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-extrabold text-slate-800 truncate">
            {statusLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsSatellite(prev => !prev)}
            className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600 hover:text-[#4B2C84] flex items-center gap-1 cursor-pointer"
            title="Cambiar vista Calles / Satélite"
          >
            <Layers className="w-3 h-3" />
            <span>{isSatellite ? 'Calles' : 'Satélite'}</span>
          </button>
          <button
            type="button"
            onClick={refreshLocation}
            disabled={isLocating}
            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-[#4B2C84] cursor-pointer disabled:opacity-50"
            title="Actualizar mi GPS"
          >
            {isLocating ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4B2C84]" /> : <Crosshair className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Mapa Leaflet */}
      <div
        ref={containerRef}
        className={`w-full bg-slate-100 relative z-0 ${compact ? 'h-[135px]' : 'h-[175px]'}`}
      />

      {/* Pie con dirección exacta */}
      <div className="px-3.5 py-2 bg-white border-t border-slate-100 flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold text-slate-600 truncate">
          📍 {coords.address}
        </p>
        <span className="text-[9.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
          GPS Vivo
        </span>
      </div>
    </div>
  );
}
