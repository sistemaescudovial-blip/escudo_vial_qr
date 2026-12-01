import React, { useState, useEffect } from 'react';
import { CheckCircle2, Edit3, Smartphone } from 'lucide-react';
import MedicalProfileCard from '../mobile/MedicalProfileCard';
import { calculateAgeFromBirthDate, readAndCompressFile } from '../../utils/profileHelpers';

const BLOOD_TYPES = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'];

/**
 * Modal de solo lectura con la ficha médica y personal completa del cliente.
 */
export function ClientDetailModal({
  qr,
  onClose,
  onEdit,
  onViewTroquel,
  baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
}) {
  if (!qr) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-slate-50 rounded-3xl p-5 w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl relative border border-slate-200 animate-in zoom-in-95 duration-200 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 leading-tight">
              Ficha Oficial del Cliente
            </h3>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              Sticker SKU: <span className="font-bold text-[#4B2C84]">{qr.sku}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-slate-200 text-slate-500 border border-slate-200 flex items-center justify-center cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Tarjeta Médica Visual idéntica a la del QR */}
        <MedicalProfileCard holder={qr.holder} />

        {/* Acciones */}
        <div className="flex items-center gap-2 pt-2 border-t border-slate-200 flex-wrap">
          <a
            href={`${baseUrl}/v/${qr.sku}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 bg-[#4B2C84] hover:bg-[#3d236b] text-white font-extrabold text-xs py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-sm"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Abrir Botón S.O.S</span>
          </a>

          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(qr)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editar / Completar Ficha</span>
            </button>
          )}

          {onViewTroquel && (
            <button
              type="button"
              onClick={() => onViewTroquel(qr)}
              className="bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs py-2.5 px-3.5 rounded-xl transition-all cursor-pointer"
            >
              Ver Troquel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Modal de edición completa del cliente desde el Panel (incluye todos los campos opcionales y Bóveda).
 */
export function ClientEditModal({ qr, onClose, onSave }) {
  const [photoUrl, setPhotoUrl] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [cedula, setCedula] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('Masculino');
  const [languages, setLanguages] = useState('');
  const [bloodType, setBloodType] = useState('O+');

  const [organDonor, setOrganDonor] = useState(false);
  const [dnr, setDnr] = useState(false);
  const [transfusionRestriction, setTransfusionRestriction] = useState(false);

  const [allergies, setAllergies] = useState('');
  const [implants, setImplants] = useState('');
  const [communicationNeeds, setCommunicationNeeds] = useState('');
  const [chronicConditions, setChronicConditions] = useState('');
  const [medications, setMedications] = useState('');

  const [insuranceCompany, setInsuranceCompany] = useState('');
  const [insurancePolicyNumber, setInsurancePolicyNumber] = useState('');

  const [contact1Name, setContact1Name] = useState('');
  const [contact1Phone, setContact1Phone] = useState('');
  const [contact2Name, setContact2Name] = useState('');
  const [contact2Phone, setContact2Phone] = useState('');

  const [documents, setDocuments] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (qr) {
      setErrorMsg('');
      const h = qr.holder || {};
      setPhotoUrl(h.photoUrl || '');
      if (h.firstName || h.lastName) {
        setFirstName(h.firstName || '');
        setLastName(h.lastName || '');
      } else {
        const parts = (h.name || '').trim().split(/\s+/);
        setFirstName(parts[0] || '');
        setLastName(parts.slice(1).join(' ') || '');
      }
      setCedula(h.cedula || '');
      setBirthDate(h.birthDate || '');
      setGender(h.gender || 'Masculino');
      setLanguages(h.languages || '');
      setBloodType(h.bloodType || 'O+');
      setOrganDonor(Boolean(h.organDonor));
      setDnr(Boolean(h.dnr));
      setTransfusionRestriction(Boolean(h.transfusionRestriction));
      setAllergies(h.allergies || '');
      setImplants(h.implants || '');
      setCommunicationNeeds(h.communicationNeeds || '');
      setChronicConditions(h.chronicConditions || '');
      setMedications(h.medications || '');
      setInsuranceCompany(h.insuranceCompany || '');
      setInsurancePolicyNumber(h.insurancePolicyNumber || '');

      const contacts = Array.isArray(h.emergencyContacts) ? h.emergencyContacts : [];
      setContact1Name(contacts[0]?.name || h.emergencyContactName || '');
      setContact1Phone(contacts[0]?.phone || h.emergencyContactPhone || h.phone || '');
      setContact2Name(contacts[1]?.name || '');
      setContact2Phone(contacts[1]?.phone || '');
      setDocuments(Array.isArray(h.documents) ? h.documents : []);
    }
  }, [qr]);

  if (!qr) return null;

  const calculatedAge = calculateAgeFromBirthDate(birthDate);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readAndCompressFile(file, { maxWidth: 400, quality: 0.75 });
      setPhotoUrl(res.dataUrl);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDocumentUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    try {
      const processed = await Promise.all(
        files.map(f => readAndCompressFile(f, { maxWidth: 1000, quality: 0.72 }))
      );
      setDocuments(prev => [...prev, ...processed]);
    } catch (err) {
      setErrorMsg(err.message);
    }
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim() || 'Usuario Escudo Vial';
    const emergencyContacts = [];
    if (contact1Name.trim() || contact1Phone.trim()) {
      emergencyContacts.push({
        name: contact1Name.trim() || 'Contacto Principal',
        phone: contact1Phone.trim(),
        role: 'CONTACTO PRINCIPAL'
      });
    }
    if (contact2Name.trim() || contact2Phone.trim()) {
      emergencyContacts.push({
        name: contact2Name.trim() || 'Contacto Secundario',
        phone: contact2Phone.trim(),
        role: 'CONTACTO SECUNDARIO'
      });
    }

    await onSave(qr.sku, {
      name: fullName,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      photoUrl,
      cedula: cedula.trim(),
      birthDate,
      gender,
      languages: languages.trim(),
      bloodType,
      organDonor,
      dnr,
      transfusionRestriction,
      allergies: allergies.trim(),
      implants: implants.trim(),
      communicationNeeds: communicationNeeds.trim(),
      chronicConditions: chronicConditions.trim(),
      medications: medications.trim(),
      insuranceCompany: insuranceCompany.trim(),
      insurancePolicyNumber: insurancePolicyNumber.trim(),
      phone: contact1Phone.trim(),
      emergencyContacts,
      documents,
      emergencyContactName: emergencyContacts[0]?.name || '',
      emergencyContactPhone: emergencyContacts[0]?.phone || '',
      insurancePolicy: insurancePolicyNumber.trim()
        ? `${insuranceCompany.trim() || 'Seguro'} #${insurancePolicyNumber.trim()}`
        : `Póliza Escudo Vial 24/7 #${qr.sku}`
    });

    setSaving(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl p-6 w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl relative border border-blue-100 animate-in zoom-in-95 duration-200 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-900">Editar Ficha del Cliente</h3>
                <span className="bg-purple-50 text-[#4B2C84] border border-purple-200 text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-md">
                  {qr.sku}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Completa o modifica los datos médicos, seguro, contactos y documentos.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>

        {/* 1. IDENTIDAD */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
          <span className="text-[11px] font-extrabold text-slate-800 uppercase tracking-wider block">
            1. Identidad y Perfil
          </span>

          <div className="flex items-center gap-3">
            {photoUrl ? (
              <img src={photoUrl} alt="Perfil" className="w-14 h-14 rounded-full object-cover border-2 border-blue-600 shrink-0" />
            ) : (
              <div className="w-14 h-14 rounded-full bg-white border border-slate-300 flex items-center justify-center text-slate-400 shrink-0 font-bold">
                Sin foto
              </div>
            )}
            <div className="flex-1 space-y-1">
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-blue-50 file:text-blue-700 cursor-pointer w-full"
              />
              {photoUrl && (
                <button type="button" onClick={() => setPhotoUrl('')} className="text-[11px] text-rose-600 font-bold hover:underline cursor-pointer">
                  Quitar foto
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Nombre *</label>
              <input type="text" required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Apellidos *</label>
              <input type="text" required value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">DNI / Identificación / Cédula</label>
              <input type="text" value={cedula} onChange={(e) => setCedula(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono font-semibold" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">Fecha de Nacimiento</label>
                {calculatedAge !== null && <span className="text-[10px] font-bold text-blue-700">{calculatedAge} años</span>}
              </div>
              <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Sexo</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2 font-semibold">
                <option value="Masculino">Masculino</option>
                <option value="Femenino">Femenino</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Grupo Sanguíneo</label>
              <select value={bloodType} onChange={(e) => setBloodType(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2 font-extrabold text-rose-700">
                {BLOOD_TYPES.map(bt => <option key={bt} value={bt}>{bt}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Idiomas</label>
              <input type="text" value={languages} onChange={(e) => setLanguages(e.target.value)} placeholder="Español, Inglés" className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2 font-semibold" />
            </div>
          </div>
        </div>

        {/* 2. DIRECTIVAS */}
        <div className="bg-rose-50/40 p-4 rounded-2xl border border-rose-200 space-y-2 text-xs">
          <span className="text-[11px] font-extrabold text-rose-800 uppercase tracking-wider block">
            2. Directivas Médicas
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 cursor-pointer">
              <input type="checkbox" checked={organDonor} onChange={(e) => setOrganDonor(e.target.checked)} className="accent-sky-600" />
              <span className="font-bold">Donante Órganos</span>
            </label>
            <label className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 cursor-pointer">
              <input type="checkbox" checked={dnr} onChange={(e) => setDnr(e.target.checked)} className="accent-rose-600" />
              <span className="font-bold">No Reanimar (DNR)</span>
            </label>
            <label className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 cursor-pointer">
              <input type="checkbox" checked={transfusionRestriction} onChange={(e) => setTransfusionRestriction(e.target.checked)} className="accent-rose-600" />
              <span className="font-bold">Restr. Transfusión</span>
            </label>
          </div>
        </div>

        {/* 3. CLÍNICA */}
        <div className="bg-blue-50/40 p-4 rounded-2xl border border-blue-100 space-y-2.5 text-xs">
          <span className="text-[11px] font-extrabold text-blue-900 uppercase tracking-wider block">
            3. Información Clínica
          </span>
          <div>
            <label className="text-[11px] font-bold text-rose-700 block mb-1">Alergias Clínicas Graves</label>
            <input type="text" value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="Ninguna" className="w-full bg-white border border-rose-200 rounded-xl px-3 py-2 font-semibold" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Implantes y Prótesis</label>
              <input type="text" value={implants} onChange={(e) => setImplants(e.target.value)} placeholder="Ninguno" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Necesidades de Comunicación</label>
              <input type="text" value={communicationNeeds} onChange={(e) => setCommunicationNeeds(e.target.value)} placeholder="Ninguno" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Condiciones Crónicas</label>
              <input type="text" value={chronicConditions} onChange={(e) => setChronicConditions(e.target.value)} placeholder="Ninguna" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Medicamentos y Dosis</label>
              <input type="text" value={medications} onChange={(e) => setMedications(e.target.value)} placeholder="Ninguno" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2" />
            </div>
          </div>
        </div>

        {/* 4. SEGURO Y CONTACTOS */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5 text-xs">
          <span className="text-[11px] font-extrabold text-slate-800 uppercase tracking-wider block">
            4. Seguro de Salud y Contactos
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Compañía de Seguro</label>
              <input type="text" value={insuranceCompany} onChange={(e) => setInsuranceCompany(e.target.value)} placeholder="Ej. Nombre de tu aseguradora" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">N° Póliza</label>
              <input type="text" value={insurancePolicyNumber} onChange={(e) => setInsurancePolicyNumber(e.target.value)} placeholder="Ej. 0000000" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input type="text" value={contact1Name} onChange={(e) => setContact1Name(e.target.value)} placeholder="Contacto Principal (Nombre)" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input type="tel" value={contact1Phone} onChange={(e) => setContact1Phone(e.target.value)} placeholder="Teléfono Principal" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono font-semibold" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input type="text" value={contact2Name} onChange={(e) => setContact2Name(e.target.value)} placeholder="Contacto Secundario (Nombre)" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2" />
            <input type="tel" value={contact2Phone} onChange={(e) => setContact2Phone(e.target.value)} placeholder="Teléfono Secundario" className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono" />
          </div>
        </div>

        {/* 5. BÓVEDA DE DOCUMENTOS */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2 text-xs">
          <span className="text-[11px] font-extrabold text-slate-800 uppercase tracking-wider block">
            5. Bóveda de Documentos
          </span>
          <input
            type="file"
            multiple
            accept="image/*,application/pdf"
            onChange={handleDocumentUpload}
            className="text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-blue-600 file:text-white cursor-pointer w-full"
          />
          {documents.length > 0 && (
            <div className="space-y-1.5">
              {documents.map((doc, idx) => (
                <div key={idx} className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-700 truncate">{doc.name}</span>
                  <button
                    type="button"
                    onClick={() => setDocuments(prev => prev.filter((_, i) => i !== idx))}
                    className="text-rose-600 font-bold hover:underline ml-2 cursor-pointer"
                  >
                    Eliminar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold px-3 py-2 rounded-xl">
            {errorMsg}
          </div>
        )}

        <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-3 rounded-xl transition-all cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs py-3 rounded-xl flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{saving ? 'Guardando...' : 'Guardar Cambios'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
