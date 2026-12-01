import React, { useState } from 'react';
import {
  AlertTriangle,
  MessageSquare,
  Activity,
  Pill,
  Lock,
  Phone,
  FileText,
  Heart,
  Ban,
  Droplets,
  User
} from 'lucide-react';
import { calculateAgeFromBirthDate, formatBirthDateDisplay } from '../../utils/profileHelpers';

export default function MedicalProfileCard({ holder }) {
  const [previewDoc, setPreviewDoc] = useState(null);

  if (!holder) return null;

  const age = calculateAgeFromBirthDate(holder.birthDate);
  const birthDisplay = formatBirthDateDisplay(holder.birthDate);
  const contacts = Array.isArray(holder.emergencyContacts) && holder.emergencyContacts.length > 0
    ? holder.emergencyContacts
    : (holder.emergencyContactName || holder.emergencyContactPhone
        ? [{ name: holder.emergencyContactName, phone: holder.emergencyContactPhone, role: 'CONTACTO PRINCIPAL' }]
        : []);
  const documents = Array.isArray(holder.documents) ? holder.documents : [];

  const handleOpenDoc = (doc) => {
    if (!doc?.dataUrl) return;
    if (doc.type?.startsWith('image/')) {
      setPreviewDoc(doc);
    } else {
      const win = window.open();
      if (win) {
        win.document.write(
          `<iframe src="${doc.dataUrl}" frameborder="0" style="border:0; top:0; left:0; bottom:0; right:0; width:100%; height:100%;" allowfullscreen></iframe>`
        );
      }
    }
  };

  return (
    <>
      <div className="w-full bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden text-slate-800">
        {/* Cabecera: Foto + Grupo Sanguíneo + Identidad */}
        <div className="px-5 pt-6 pb-5 flex flex-col items-center text-center border-b border-slate-100">
          {holder.photoUrl ? (
            <img
              src={holder.photoUrl}
              alt={holder.name || 'Foto de perfil'}
              className="w-20 h-20 rounded-full object-cover border-2 border-blue-600 shadow-sm mb-3"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-slate-100 border-2 border-blue-600/30 text-slate-400 flex items-center justify-center mb-3">
              <User className="w-8 h-8" />
            </div>
          )}

          <span className="text-[11px] font-bold tracking-widest text-slate-500 uppercase">
            GRUPO SANGUÍNEO
          </span>
          <div className="text-4xl font-black text-slate-900 tracking-tight mt-0.5 mb-2">
            {holder.bloodType || 'O+'}
          </div>

          <h2 className="text-xl font-extrabold text-slate-900 leading-snug max-w-xs">
            {holder.name || 'Usuario Escudo Vial'}
          </h2>

          <p className="text-xs text-slate-500 font-medium mt-1.5 leading-relaxed">
            {[
              age !== null ? `${age} años` : null,
              holder.gender || null,
              birthDisplay ? `Nació el ${birthDisplay}` : null
            ]
              .filter(Boolean)
              .join(' • ') || 'Datos de identidad registrados'}
          </p>

          {holder.cedula && (
            <p className="text-xs font-bold text-slate-600 mt-1.5">
              DNI / Identificación: <span className="font-mono text-slate-800">{holder.cedula}</span>
            </p>
          )}

          {holder.languages && (
            <p className="text-xs text-slate-600 font-medium mt-1 flex items-center justify-center gap-1.5">
              <span role="img" aria-label="idiomas">🗣️</span>
              <span>Idiomas: {holder.languages}</span>
            </p>
          )}

          {/* Badges de Directivas Médicas */}
          {(holder.organDonor || holder.dnr || holder.transfusionRestriction) && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3">
              {holder.organDonor && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-bold">
                  <Heart className="w-3 h-3 text-sky-600" />
                  Donante de Órganos
                </span>
              )}
              {holder.dnr && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold">
                  <AlertTriangle className="w-3 h-3 text-rose-600" />
                  No Reanimar (DNR)
                </span>
              )}
              {holder.transfusionRestriction && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold">
                  <Ban className="w-3 h-3 text-rose-600" />
                  Restricción Transfusión
                </span>
              )}
            </div>
          )}

          {/* Recuadro de Alergias Clínicas Graves */}
          <div className="w-full mt-4 rounded-2xl border border-rose-700/70 bg-rose-50/70 px-4 py-3 text-left">
            <div className="flex items-center gap-1.5 text-rose-800 font-extrabold text-[11px] uppercase tracking-wider">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>ALERGIAS CLÍNICAS GRAVES:</span>
            </div>
            <p className="text-sm font-extrabold text-rose-900 mt-1">
              {holder.allergies || 'Ninguna'}
            </p>
          </div>
        </div>

        {/* Bloques Clínicos con borde lateral */}
        <div className="divide-y divide-slate-100 text-left">
          {/* Implantes Médicos y Prótesis */}
          <div className="px-5 py-4 border-l-4 border-l-rose-500">
            <div className="flex items-center gap-2 text-rose-600 font-extrabold text-[11px] uppercase tracking-wider">
              <Droplets className="w-3.5 h-3.5 shrink-0" />
              <span>IMPLANTES MÉDICOS Y PRÓTESIS</span>
            </div>
            <p className="text-sm font-semibold text-slate-800 mt-1.5">
              {holder.implants || 'Ninguno'}
            </p>
          </div>

          {/* Necesidades de Comunicación */}
          <div className="px-5 py-4 border-l-4 border-l-blue-500">
            <div className="flex items-center gap-2 text-blue-700 font-extrabold text-[11px] uppercase tracking-wider">
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>NECESIDADES DE COMUNICACIÓN</span>
            </div>
            <p className="text-sm font-semibold text-slate-800 mt-1.5">
              {holder.communicationNeeds || 'Ninguno'}
            </p>
          </div>

          {/* Condiciones Médicas Crónicas */}
          <div className="px-5 py-4 border-l-4 border-l-blue-600">
            <div className="flex items-center gap-2 text-slate-800 font-extrabold text-[11px] uppercase tracking-wider">
              <Activity className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span>CONDICIONES MÉDICAS CRÓNICAS</span>
            </div>
            <p className="text-sm font-semibold text-slate-800 mt-1.5">
              {holder.chronicConditions || 'Ninguna'}
            </p>
          </div>

          {/* Medicamentos y Dosis */}
          <div className="px-5 py-4 border-l-4 border-l-blue-600">
            <div className="flex items-center gap-2 text-slate-800 font-extrabold text-[11px] uppercase tracking-wider">
              <Pill className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span>MEDICAMENTOS Y DOSIS</span>
            </div>
            <p className="text-sm font-semibold text-slate-800 mt-1.5">
              {holder.medications || 'Ninguno'}
            </p>
          </div>

          {/* Seguro de Salud */}
          <div className="px-5 py-4 border-l-4 border-l-blue-600">
            <div className="flex items-center gap-2 text-slate-800 font-extrabold text-[11px] uppercase tracking-wider mb-2.5">
              <Lock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span>SEGURO DE SALUD</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  COMPAÑÍA
                </span>
                <span className="text-sm font-semibold text-slate-800 mt-0.5 block">
                  {holder.insuranceCompany || 'No especificada'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  N° PÓLIZA
                </span>
                <span className="text-sm font-semibold text-slate-800 font-mono mt-0.5 block">
                  {holder.insurancePolicyNumber || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Contactos de Emergencia */}
          <div className="px-5 py-4 border-l-4 border-l-rose-600">
            <div className="flex items-center gap-2 text-slate-900 font-extrabold text-[11px] uppercase tracking-wider mb-3">
              <Phone className="w-3.5 h-3.5 text-slate-700 shrink-0" />
              <span>CONTACTOS DE EMERGENCIA</span>
            </div>

            {contacts.length > 0 ? (
              <div className="space-y-2.5">
                {contacts.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-sm leading-tight truncate">
                        {c.name || 'Contacto de Emergencia'}
                      </div>
                      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-1">
                        {c.role || (idx === 0 ? 'CONTACTO PRINCIPAL' : 'CONTACTO SECUNDARIO')}
                      </div>
                      {c.phone && (
                        <div className="text-[11px] text-slate-600 font-mono mt-0.5">
                          {c.phone}
                        </div>
                      )}
                    </div>

                    {c.phone && (
                      <a
                        href={`tel:${c.phone}`}
                        className="bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-xs shrink-0 transition-all"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Llamar</span>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">No hay contactos de emergencia registrados.</p>
            )}
          </div>

          {/* Bóveda de Documentos */}
          <div className="px-5 py-4">
            <div className="flex items-center gap-2 text-slate-900 font-extrabold text-sm">
              <FileText className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Bóveda de Documentos</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Documentos oficiales e información clínica cargada por el paciente:
            </p>

            {documents.length > 0 ? (
              <div className="space-y-2 mt-3">
                {documents.map((doc, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                      <span className="text-xs font-semibold text-slate-700 truncate">
                        {doc.name || `Documento_${idx + 1}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenDoc(doc)}
                      className="text-blue-600 hover:text-blue-800 font-extrabold text-xs px-2.5 py-1 rounded-lg hover:bg-blue-50 transition-colors cursor-pointer shrink-0"
                    >
                      VER
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic mt-2">
                No hay documentos cargados en la bóveda.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Visor de imagen de documento */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-3 space-y-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-slate-800 truncate">{previewDoc.name}</span>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <img
              src={previewDoc.dataUrl}
              alt={previewDoc.name}
              className="w-full max-h-[75vh] object-contain rounded-xl bg-slate-100"
            />
          </div>
        </div>
      )}
    </>
  );
}
