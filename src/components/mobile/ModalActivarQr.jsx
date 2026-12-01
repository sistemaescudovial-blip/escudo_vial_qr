import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import confetti from 'canvas-confetti';
import { calculateAgeFromBirthDate, readAndCompressFile } from '../../utils/profileHelpers';

const BLOOD_TYPES = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'];

export default function ModalActivarQr({ isOpen, onClose, targetSku: propSku }) {
  const { activeSku, currentQr, activateQr } = useApp();
  const effectiveSku = (propSku || activeSku || '').replace(/[#-]/g, '').toUpperCase();
  const isAlreadyActive = currentQr?.status === 'active';

  // 1. Identidad y Perfil
  const [photoUrl, setPhotoUrl] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [cedula, setCedula] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState('Masculino');
  const [languages, setLanguages] = useState('Español');
  const [bloodType, setBloodType] = useState('O+');

  // 2. Directivas Médicas (Opcionales)
  const [organDonor, setOrganDonor] = useState(false);
  const [dnr, setDnr] = useState(false);
  const [transfusionRestriction, setTransfusionRestriction] = useState(false);

  // 3. Información Clínica (Opcionales -> "Ninguno/Ninguna" por defecto al mostrar)
  const [allergies, setAllergies] = useState('');
  const [implants, setImplants] = useState('');
  const [communicationNeeds, setCommunicationNeeds] = useState('');
  const [chronicConditions, setChronicConditions] = useState('');
  const [medications, setMedications] = useState('');

  // 4. Seguro de Salud (Opcional)
  const [insuranceCompany, setInsuranceCompany] = useState('');
  const [insurancePolicyNumber, setInsurancePolicyNumber] = useState('');

  // 5. Contactos de Emergencia
  const [contact1Name, setContact1Name] = useState('');
  const [contact1Phone, setContact1Phone] = useState('');
  const [contact2Name, setContact2Name] = useState('');
  const [contact2Phone, setContact2Phone] = useState('');

  // 6. Bóveda de Documentos (Opcional)
  const [documents, setDocuments] = useState([]);

  const [formError, setFormError] = useState('');
  const [view, setView] = useState('form'); // 'form' | 'success'
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFormError('');
      setView(isAlreadyActive ? 'success' : 'form');
      if (currentQr?.holder) {
        const h = currentQr.holder;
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
        setLanguages(h.languages || 'Español');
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
    }
  }, [isOpen, isAlreadyActive, currentQr]);

  if (!isOpen) return null;

  const calculatedAge = calculateAgeFromBirthDate(birthDate);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readAndCompressFile(file, { maxWidth: 400, quality: 0.75 });
      setPhotoUrl(res.dataUrl);
    } catch (err) {
      setFormError(err.message);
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
      setFormError(err.message);
    }
    e.target.value = '';
  };

  const removeDocument = (idx) => {
    setDocuments(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');

    if (!firstName.trim() || !lastName.trim()) {
      setFormError('Por favor ingresa tu Nombre y Apellido.');
      return;
    }
    if (!cedula.trim()) {
      setFormError('Por favor ingresa tu DNI / Cédula de Identidad.');
      return;
    }
    if (!birthDate) {
      setFormError('Por favor ingresa tu Fecha de Nacimiento.');
      return;
    }
    if (!contact1Name.trim() || !contact1Phone.trim()) {
      setFormError('Por favor ingresa al menos un Contacto de Emergencia Principal (Nombre y Teléfono).');
      return;
    }

    setLoading(true);
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
    const emergencyContacts = [
      { name: contact1Name.trim(), phone: contact1Phone.trim(), role: 'CONTACTO PRINCIPAL' }
    ];
    if (contact2Name.trim() || contact2Phone.trim()) {
      emergencyContacts.push({
        name: contact2Name.trim() || 'Contacto Secundario',
        phone: contact2Phone.trim(),
        role: 'CONTACTO SECUNDARIO'
      });
    }

    setTimeout(() => {
      activateQr({
        sku: effectiveSku,
        photoUrl,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        name: fullName,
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
        documents
      });

      setLoading(false);
      setView('success');

      try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } catch {
        // Ignorar
      }
    }, 800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm transition-opacity duration-300 animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl p-5 w-full max-w-lg flex flex-col shadow-2xl relative border border-blue-100 max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-200">
        <button
          type="button"
          aria-label="Cerrar modal"
          onClick={onClose}
          className="sticky top-0 ml-auto -mb-8 w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 hover:bg-slate-200 flex items-center justify-center transition-colors cursor-pointer z-10"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        {view === 'form' ? (
          <div className="flex flex-col w-full">
            <div className="flex items-start gap-3.5 pr-8">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 shadow-sm border border-blue-100">
                <span className="material-symbols-outlined text-[28px]">medical_information</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1 flex-wrap">
                  <h3 className="text-slate-900 font-extrabold text-[17px] leading-tight">Activa tu Ficha Médica</h3>
                  <span className="bg-blue-100 text-blue-700 font-extrabold text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0">
                    REGISTRO ÚNICO
                  </span>
                </div>
                <p className="text-slate-500 text-[12px] font-semibold mt-0.5">
                  SKU Detectado: <span className="font-mono text-[#4B2C84] font-bold">{effectiveSku}</span>
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-4 text-left">
              {/* 1. IDENTIDAD Y PERFIL */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-3">
                <h4 className="font-extrabold text-[12px] text-slate-800 uppercase tracking-wider border-b border-slate-200 pb-1.5">
                  1. Identidad y Perfil
                </h4>

                {/* Foto de perfil opcional */}
                <div className="flex items-center gap-3">
                  {photoUrl ? (
                    <img src={photoUrl} alt="Perfil" className="w-14 h-14 rounded-full object-cover border-2 border-blue-600 shrink-0" />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-white border border-slate-300 flex items-center justify-center text-slate-400 shrink-0">
                      <span className="material-symbols-outlined text-[26px]">person</span>
                    </div>
                  )}
                  <div className="flex-1">
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Foto de Perfil (Opcional)</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer w-full"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Nombre *</label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ej. Yonaiker Domingo"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[13px] font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Apellidos *</label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Ej. Marcano Pante"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[13px] font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">DNI / Identificación / Cédula *</label>
                    <input
                      type="text"
                      required
                      value={cedula}
                      onChange={(e) => setCedula(e.target.value)}
                      placeholder="Ej. 26131860"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[13px] font-mono font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-slate-700">Fecha de Nacimiento *</label>
                      {calculatedAge !== null && (
                        <span className="text-[10px] font-extrabold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                          {calculatedAge} años
                        </span>
                      )}
                    </div>
                    <input
                      type="date"
                      required
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[13px] font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Sexo *</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-[12px] font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                    >
                      <option value="Masculino">Masculino</option>
                      <option value="Femenino">Femenino</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Grupo Sanguíneo *</label>
                    <select
                      value={bloodType}
                      onChange={(e) => setBloodType(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-[12px] font-extrabold text-rose-700 focus:outline-none focus:border-blue-600"
                    >
                      {BLOOD_TYPES.map(bt => (
                        <option key={bt} value={bt}>{bt}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Idiomas (Opcional)</label>
                    <input
                      type="text"
                      value={languages}
                      onChange={(e) => setLanguages(e.target.value)}
                      placeholder="Ej. Español, Inglés"
                      className="w-full bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-[12px] font-semibold text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>

              {/* 2. ALERTAS Y DIRECTIVAS MÉDICAS (OPCIONALES) */}
              <div className="bg-rose-50/40 border border-rose-200/80 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between border-b border-rose-200/60 pb-1.5">
                  <h4 className="font-extrabold text-[12px] text-rose-800 uppercase tracking-wider">
                    2. Directivas Médicas (Opcional)
                  </h4>
                </div>
                <div className="flex flex-col gap-1.5 text-[12px]">
                  <label className="flex items-center gap-2.5 bg-white px-3 py-2 rounded-xl border border-slate-200 cursor-pointer">
                    <input type="checkbox" checked={organDonor} onChange={(e) => setOrganDonor(e.target.checked)} className="accent-sky-600 w-4 h-4" />
                    <span className="font-bold text-slate-800">Donante de Órganos</span>
                  </label>
                  <label className="flex items-center gap-2.5 bg-white px-3 py-2 rounded-xl border border-slate-200 cursor-pointer">
                    <input type="checkbox" checked={dnr} onChange={(e) => setDnr(e.target.checked)} className="accent-rose-600 w-4 h-4" />
                    <span className="font-bold text-slate-800">No Reanimar (DNR)</span>
                  </label>
                  <label className="flex items-center gap-2.5 bg-white px-3 py-2 rounded-xl border border-slate-200 cursor-pointer">
                    <input type="checkbox" checked={transfusionRestriction} onChange={(e) => setTransfusionRestriction(e.target.checked)} className="accent-rose-600 w-4 h-4" />
                    <span className="font-bold text-slate-800">Restricción de Transfusión</span>
                  </label>
                </div>
              </div>

              {/* 3. INFORMACIÓN CLÍNICA (OPCIONALES) */}
              <div className="bg-blue-50/40 border border-blue-100 rounded-2xl p-3.5 space-y-2.5">
                <h4 className="font-extrabold text-[12px] text-blue-900 uppercase tracking-wider border-b border-blue-100 pb-1.5">
                  3. Información Clínica (Opcional)
                </h4>

                <div>
                  <label className="text-[11px] font-bold text-rose-700 block mb-1">Alergias Clínicas Graves</label>
                  <input
                    type="text"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder="Ej. Penicilina, Rinitis (dejar vacío si Ninguna)"
                    className="w-full bg-white border border-rose-200 rounded-xl px-3 py-2 text-[12px] font-semibold text-slate-900 focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Implantes Médicos y Prótesis</label>
                    <input
                      type="text"
                      value={implants}
                      onChange={(e) => setImplants(e.target.value)}
                      placeholder="Ninguno"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[12px] font-medium text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Necesidades de Comunicación</label>
                    <input
                      type="text"
                      value={communicationNeeds}
                      onChange={(e) => setCommunicationNeeds(e.target.value)}
                      placeholder="Ninguno"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[12px] font-medium text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">Condiciones Médicas Crónicas</label>
                  <input
                    type="text"
                    value={chronicConditions}
                    onChange={(e) => setChronicConditions(e.target.value)}
                    placeholder="Ej. Hipertensión, Asma (dejar vacío si Ninguna)"
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[12px] font-medium text-slate-900"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">Medicamentos y Dosis</label>
                  <input
                    type="text"
                    value={medications}
                    onChange={(e) => setMedications(e.target.value)}
                    placeholder="Ej. Losartán 50mg (dejar vacío si Ninguno)"
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[12px] font-medium text-slate-900"
                  />
                </div>
              </div>

              {/* 4. SEGURO DE SALUD (OPCIONAL) */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                <h4 className="font-extrabold text-[12px] text-slate-800 uppercase tracking-wider border-b border-slate-200 pb-1.5">
                  4. Seguro de Salud (Opcional)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Compañía de Seguro</label>
                    <input
                      type="text"
                      value={insuranceCompany}
                      onChange={(e) => setInsuranceCompany(e.target.value)}
                      placeholder="Ej. Seguros Constitución"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[12px] font-medium text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">N° de Póliza</label>
                    <input
                      type="text"
                      value={insurancePolicyNumber}
                      onChange={(e) => setInsurancePolicyNumber(e.target.value)}
                      placeholder="Ej. 9057191"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-[12px] font-mono font-medium text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* 5. CONTACTOS DE EMERGENCIA */}
              <div className="bg-teal-50/50 border border-teal-200 rounded-2xl p-3.5 space-y-2.5">
                <h4 className="font-extrabold text-[12px] text-teal-900 uppercase tracking-wider border-b border-teal-200 pb-1.5">
                  5. Contactos de Emergencia
                </h4>

                <div className="bg-white p-2.5 rounded-xl border border-teal-100 space-y-2">
                  <span className="text-[10px] font-extrabold text-teal-700 uppercase block">Contacto Principal *</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={contact1Name}
                      onChange={(e) => setContact1Name(e.target.value)}
                      placeholder="Nombre completo *"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-[12px] font-semibold text-slate-900"
                    />
                    <input
                      type="tel"
                      required
                      value={contact1Phone}
                      onChange={(e) => setContact1Phone(e.target.value)}
                      placeholder="Teléfono *"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-[12px] font-mono font-semibold text-slate-900"
                    />
                  </div>
                </div>

                <div className="bg-white p-2.5 rounded-xl border border-slate-200 space-y-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Contacto Secundario (Opcional)</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={contact2Name}
                      onChange={(e) => setContact2Name(e.target.value)}
                      placeholder="Nombre (Opcional)"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-[12px] font-medium text-slate-900"
                    />
                    <input
                      type="tel"
                      value={contact2Phone}
                      onChange={(e) => setContact2Phone(e.target.value)}
                      placeholder="Teléfono (Opcional)"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-[12px] font-mono font-medium text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* 6. BÓVEDA DE DOCUMENTOS (OPCIONAL) */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                  <h4 className="font-extrabold text-[12px] text-slate-800 uppercase tracking-wider">
                    6. Bóveda de Documentos (Opcional)
                  </h4>
                </div>
                <p className="text-[11px] text-slate-500">
                  Sube informes médicos, récipes o pólizas (imágenes o PDF livianos).
                </p>
                <input
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  onChange={handleDocumentUpload}
                  className="text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer w-full"
                />
                {documents.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {documents.map((doc, idx) => (
                      <div key={idx} className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-700 truncate">{doc.name}</span>
                        <button
                          type="button"
                          onClick={() => removeDocument(idx)}
                          className="text-rose-600 font-bold hover:underline ml-2 cursor-pointer"
                        >
                          Quitar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {formError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-[12px] font-bold px-3 py-2 rounded-xl">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-1 w-full bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-extrabold text-[13px] py-3.5 rounded-xl flex items-center justify-center gap-2 uppercase tracking-wider shadow-md transition-all cursor-pointer disabled:opacity-80 disabled:cursor-not-allowed"
              >
                <span className={`material-symbols-outlined text-[19px] ${loading ? 'animate-spin' : ''}`}>
                  {loading ? 'sync' : 'verified_user'}
                </span>
                <span>{loading ? 'Guardando Ficha y Activando...' : 'CONTINUAR Y ACTIVAR'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full text-slate-500 hover:text-slate-800 text-[12px] font-semibold py-1.5 transition-colors cursor-pointer text-center"
              >
                Hacerlo más tarde
              </button>
            </form>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center w-full py-2">
            <div className="relative flex items-center justify-center w-20 h-20 mb-3">
              <div className="absolute inset-0 rounded-full bg-teal-100 animate-ping opacity-60" />
              <div className="relative w-20 h-20 rounded-full bg-gradient-to-tr from-[#00A896] to-emerald-400 text-white flex items-center justify-center shadow-lg shadow-teal-500/30 animate-success-pop">
                <span className="material-symbols-outlined text-[44px] font-bold">check</span>
              </div>
            </div>

            <span className="bg-teal-50 text-[#00A896] border border-teal-200 text-[10px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider mb-2 inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00A896] animate-pulse" />
              PROTECCIÓN ACTIVA
            </span>

            <h3 className="text-slate-900 font-extrabold text-[20px] tracking-tight leading-tight">
              ¡Ficha Médica Activada!
            </h3>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 mt-3 w-full text-left space-y-2">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">SKU Vinculado</span>
                <span className="text-[12px] font-extrabold font-mono text-[#4B2C84] bg-purple-50 px-2 py-0.5 rounded border border-purple-100">
                  {effectiveSku}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Titular</span>
                <span className="text-[12px] font-bold text-slate-800">
                  {currentQr?.holder?.name || `${firstName} ${lastName}`.trim()}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Grupo Sanguíneo</span>
                <span className="text-[12px] font-black text-rose-700">
                  {currentQr?.holder?.bloodType || bloodType}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Estado</span>
                <span className="text-[11px] font-extrabold text-teal-600 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[15px]">verified</span> Cobertura 24/7
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-extrabold text-[13px] py-3 rounded-xl flex items-center justify-center gap-2 uppercase tracking-wider shadow-md transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">done_all</span>
              <span>ENTENDIDO</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
