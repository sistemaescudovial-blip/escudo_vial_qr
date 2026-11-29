import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import confetti from 'canvas-confetti';

const AGE_GROUPS = [
  'Menos de 18 años',
  '18–25 años',
  '26–35 años',
  '36–45 años',
  '46–55 años',
  '56–65 años',
  '66 años o más',
  'Solo colocar la edad'
];

const OCCUPATIONS = [
  'Administración o gestión',
  'Comercio o ventas',
  'Construcción u oficios',
  'Docencia o investigación',
  'Estudiante',
  'Jubilado/a o pensionista',
  'Labores del hogar',
  'Profesional independiente',
  'Servicios de salud',
  'Servicios personales o turismo',
  'Trabajo agrícola o ganadero',
  'Trabajo de oficina',
  'Transporte o logística',
  'Otra ocupación'
];

const CHRONIC_DISEASES = [
  'Diabetes',
  'Hipertensión arterial',
  'Enfermedad cardíaca',
  'Enfermedad respiratoria crónica, como asma o EPOC',
  'Enfermedad renal crónica',
  'Cáncer actual o previo',
  'Enfermedad neurológica',
  'Enfermedad autoinmune o reumatológica',
  'Otra enfermedad persistente o crónica',
  'Ninguna de las anteriores'
];

const COUNTRY_CODES = [
  { code: '+58', label: '🇻🇪 +58' },
  { code: '+1', label: '🇺🇸 +1' },
  { code: '+57', label: '🇨🇴 +57' },
  { code: '+34', label: '🇪🇸 +34' },
  { code: '+52', label: '🇲🇽 +52' },
  { code: '+54', label: '🇦🇷 +54' },
  { code: '+56', label: '🇨🇱 +56' },
  { code: '+51', label: '🇵🇪 +51' }
];

const EMPTY_CONTACTS = [
  { name: '', phone: '' },
  { name: '', phone: '' },
  { name: '', phone: '' }
];

export default function ModalActivarQr({ isOpen, onClose, targetSku: propSku }) {
  const { activeSku, currentQr, activateQr } = useApp();
  const effectiveSku = (propSku || activeSku || '').replace(/[#-]/g, '').toUpperCase();
  const isAlreadyActive = currentQr?.status === 'active';

  // Sección 1: Datos personales y de contacto
  const [firstName, setFirstName] = useState('');
  const [lastName1, setLastName1] = useState('');
  const [lastName2, setLastName2] = useState('');
  const [ageGroup, setAgeGroup] = useState('');
  const [customAge, setCustomAge] = useState('');
  const [gender, setGender] = useState('');
  const [occupation, setOccupation] = useState('');
  const [phoneCountry, setPhoneCountry] = useState('+58');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // Sección 2: Declaración de salud
  const [chronicDiseases, setChronicDiseases] = useState([]);
  const [otherDiseaseDetail, setOtherDiseaseDetail] = useState('');
  const [hadSurgery, setHadSurgery] = useState('');
  const [surgeryDetail, setSurgeryDetail] = useState('');
  const [takesChronicMeds, setTakesChronicMeds] = useState('');
  const [chronicMedsDetail, setChronicMedsDetail] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [otherHealthNote, setOtherHealthNote] = useState('');

  // Sección 3: 3 Contactos de emergencia opcionales
  const [emergencyContacts, setEmergencyContacts] = useState(EMPTY_CONTACTS);

  const [formError, setFormError] = useState('');
  const [view, setView] = useState('form'); // 'form' | 'success'
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFormError('');
      setView(isAlreadyActive ? 'success' : 'form');
      if (currentQr?.holder) {
        const h = currentQr.holder;
        setFirstName(h.firstName || '');
        setLastName1(h.lastName1 || '');
        setLastName2(h.lastName2 || '');
        setAgeGroup(h.ageGroup || '');
        setCustomAge(h.customAge || '');
        setGender(h.gender || '');
        setOccupation(h.occupation || '');
        setPhoneCountry(h.phoneCountry || '+58');
        setPhone(h.phone || '');
        setEmail(h.email || '');
        setChronicDiseases(Array.isArray(h.chronicDiseases) ? h.chronicDiseases : []);
        setOtherDiseaseDetail(h.otherDiseaseDetail || '');
        setHadSurgery(h.hadSurgery || '');
        setSurgeryDetail(h.surgeryDetail || '');
        setTakesChronicMeds(h.takesChronicMeds || '');
        setChronicMedsDetail(h.chronicMedsDetail || '');
        setHeightCm(h.heightCm || '');
        setWeightKg(h.weightKg || '');
        setOtherHealthNote(h.otherHealthNote || '');

        if (Array.isArray(h.emergencyContacts) && h.emergencyContacts.length > 0) {
          const filled = [0, 1, 2].map(idx => ({
            name: h.emergencyContacts[idx]?.name || '',
            phone: h.emergencyContacts[idx]?.phone || ''
          }));
          setEmergencyContacts(filled);
        } else {
          setEmergencyContacts(EMPTY_CONTACTS);
        }
      }
    }
  }, [isOpen, isAlreadyActive, currentQr]);

  if (!isOpen) return null;

  const toggleDisease = (disease) => {
    setChronicDiseases(prev => {
      if (disease === 'Ninguna de las anteriores') {
        return prev.includes(disease) ? [] : [disease];
      }
      const withoutNone = prev.filter(d => d !== 'Ninguna de las anteriores');
      return withoutNone.includes(disease)
        ? withoutNone.filter(d => d !== disease)
        : [...withoutNone, disease];
    });
  };

  const updateEmergencyContact = (index, field, value) => {
    setEmergencyContacts(prev =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');

    if (!firstName.trim() || !lastName1.trim()) {
      setFormError('Por favor ingresa tu Nombre y Primer Apellido.');
      return;
    }
    if (!ageGroup) {
      setFormError('Por favor selecciona tu grupo de edad.');
      return;
    }
    if (ageGroup === 'Solo colocar la edad' && !String(customAge).trim()) {
      setFormError('Por favor escribe tu edad.');
      return;
    }
    if (!gender) {
      setFormError('Por favor selecciona tu sexo.');
      return;
    }
    if (!occupation) {
      setFormError('Por favor selecciona tu ocupación o actividad principal.');
      return;
    }
    if (!phone.trim() || !email.trim()) {
      setFormError('Por favor ingresa tu número de teléfono y correo electrónico.');
      return;
    }
    if (chronicDiseases.length === 0) {
      setFormError('Por favor marca al menos una opción en enfermedades persistentes o crónicas.');
      return;
    }
    if (!hadSurgery) {
      setFormError('Por favor indica si te has sometido a alguna cirugía.');
      return;
    }
    if (!takesChronicMeds) {
      setFormError('Por favor indica si utilizas actualmente medicamentos de forma continua.');
      return;
    }
    if (!String(heightCm).trim() || !String(weightKg).trim()) {
      setFormError('Por favor ingresa tu estatura (cm) y peso actual (kg).');
      return;
    }

    setLoading(true);
    const fullName = [firstName.trim(), lastName1.trim(), lastName2.trim()].filter(Boolean).join(' ');

    setTimeout(() => {
      activateQr({
        sku: effectiveSku,
        name: fullName,
        firstName: firstName.trim(),
        lastName1: lastName1.trim(),
        lastName2: lastName2.trim(),
        ageGroup,
        customAge: ageGroup === 'Solo colocar la edad' ? String(customAge).trim() : '',
        gender,
        occupation,
        phoneCountry,
        phone: phone.trim(),
        email: email.trim(),
        chronicDiseases,
        otherDiseaseDetail: otherDiseaseDetail.trim(),
        hadSurgery,
        surgeryDetail: surgeryDetail.trim(),
        takesChronicMeds,
        chronicMedsDetail: chronicMedsDetail.trim(),
        heightCm: String(heightCm).trim(),
        weightKg: String(weightKg).trim(),
        otherHealthNote: otherHealthNote.trim(),
        emergencyContacts
      });

      setLoading(false);
      setView('success');

      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch {
        // Ignorar si falla confetti
      }
    }, 900);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm transition-opacity duration-300 animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl p-5 w-full max-w-lg flex flex-col shadow-2xl relative border border-teal-100 max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-200">
        {/* Botón Cerrar X */}
        <button
          type="button"
          aria-label="Cerrar modal"
          onClick={onClose}
          className="sticky top-0 ml-auto -mb-8 w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 hover:bg-slate-200 flex items-center justify-center transition-colors cursor-pointer z-10"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        {view === 'form' ? (
          /* VISTA 1: Formulario Completo de Vinculación */
          <div className="flex flex-col w-full">
            {/* Cabecera del Modal Activa tu QR */}
            <div className="flex items-start gap-3.5 pr-8">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#00A896] flex items-center justify-center shrink-0 shadow-sm border border-teal-100">
                <span className="material-symbols-outlined text-[28px]">qr_code_scanner</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1 flex-wrap">
                  <h3 className="text-slate-900 font-extrabold text-[17px] leading-tight">Activa tu QR</h3>
                  <span className="bg-teal-100 text-[#00A896] font-extrabold text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0">
                    REGISTRO ÚNICO
                  </span>
                </div>
                <p className="text-slate-500 text-[12px] font-semibold mt-0.5">
                  SKU Detectado: <span className="font-mono text-[#532C8C] font-bold">{effectiveSku}</span>
                </p>
              </div>
            </div>

            <p className="text-slate-600 text-[12px] mt-3 leading-snug bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              Para vincular tu sticker físico, completa tus datos personales y declaración de salud. Esta información es confidencial y solo será consultada por la empresa.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-4 text-left">
              {/* ============================================================
                  SECCIÓN 1: DATOS PERSONALES Y DE CONTACTO
                 ============================================================ */}
              <div className="bg-purple-50/50 border border-purple-100 rounded-2xl p-3.5 space-y-3.5">
                <div className="flex items-center gap-2 border-b border-purple-100 pb-2">
                  <span className="material-symbols-outlined text-[18px] text-[#532C8C]">person_pin</span>
                  <h4 className="font-extrabold text-[13px] text-[#532C8C] uppercase tracking-wide">
                    Datos personales y de contacto
                  </h4>
                </div>

                {/* 1. Nombre completo */}
                <div className="space-y-2">
                  <label className="text-[12px] font-bold text-slate-800 block">
                    <span className="text-rose-500">*</span> 1. Nombre completo de la persona solicitante
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Nombre *"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-[13px] font-semibold placeholder:text-slate-400 focus:outline-none focus:border-[#532C8C]"
                    />
                    <input
                      type="text"
                      required
                      value={lastName1}
                      onChange={(e) => setLastName1(e.target.value)}
                      placeholder="Primer Apellido *"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-[13px] font-semibold placeholder:text-slate-400 focus:outline-none focus:border-[#532C8C]"
                    />
                    <input
                      type="text"
                      value={lastName2}
                      onChange={(e) => setLastName2(e.target.value)}
                      placeholder="Segundo Apellido"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-[13px] font-semibold placeholder:text-slate-400 focus:outline-none focus:border-[#532C8C]"
                    />
                  </div>
                </div>

                {/* 2. Grupo de edad */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block">
                    <span className="text-rose-500">*</span> 2. ¿A qué grupo de edad pertenece?
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {AGE_GROUPS.map(opt => (
                      <label
                        key={opt}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-[12px] cursor-pointer transition-all ${
                          ageGroup === opt
                            ? 'bg-[#532C8C] text-white border-[#532C8C] font-bold'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <input
                          type="radio"
                          name="ageGroup"
                          value={opt}
                          checked={ageGroup === opt}
                          onChange={() => setAgeGroup(opt)}
                          className="accent-white"
                        />
                        <span className="leading-tight">{opt}</span>
                      </label>
                    ))}
                  </div>
                  {ageGroup === 'Solo colocar la edad' && (
                    <input
                      type="number"
                      min="1"
                      max="120"
                      value={customAge}
                      onChange={(e) => setCustomAge(e.target.value)}
                      placeholder="Escribe tu edad exacta (ej. 34)"
                      className="w-full mt-1.5 bg-white border border-purple-300 rounded-xl px-3 py-2 text-slate-900 text-[13px] font-semibold focus:outline-none focus:border-[#532C8C]"
                    />
                  )}
                </div>

                {/* 3. Sexo */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block">
                    <span className="text-rose-500">*</span> 3. Sexo de la persona asegurada
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Masculino', 'Femenino'].map(opt => (
                      <label
                        key={opt}
                        className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-[12px] cursor-pointer transition-all ${
                          gender === opt
                            ? 'bg-[#532C8C] text-white border-[#532C8C] font-bold'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <input
                          type="radio"
                          name="gender"
                          value={opt}
                          checked={gender === opt}
                          onChange={() => setGender(opt)}
                          className="accent-white"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* 4. Ocupación */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block" htmlFor="qrOccupationSelect">
                    <span className="text-rose-500">*</span> 4. ¿Cuál es la ocupación o actividad principal de la persona asegurada?
                  </label>
                  <select
                    id="qrOccupationSelect"
                    required
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 text-[13px] font-semibold focus:outline-none focus:border-[#532C8C]"
                  >
                    <option value="">Selecciona una ocupación...</option>
                    {OCCUPATIONS.map(occ => (
                      <option key={occ} value={occ}>{occ}</option>
                    ))}
                  </select>
                </div>

                {/* 5. Teléfono de contacto */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block" htmlFor="qrPhoneInput">
                    <span className="text-rose-500">*</span> 5. Número de teléfono de contacto
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={phoneCountry}
                      onChange={(e) => setPhoneCountry(e.target.value)}
                      className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-slate-900 text-[12px] font-bold focus:outline-none focus:border-[#532C8C] shrink-0"
                    >
                      {COUNTRY_CODES.map(c => (
                        <option key={c.code} value={c.code}>{c.label}</option>
                      ))}
                    </select>
                    <input
                      id="qrPhoneInput"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="412-1234567"
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-[13px] font-semibold placeholder:text-slate-400 focus:outline-none focus:border-[#532C8C]"
                    />
                  </div>
                </div>

                {/* 6. Correo electrónico */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block" htmlFor="qrEmailInput">
                    <span className="text-rose-500">*</span> 6. Correo electrónico de contacto
                  </label>
                  <input
                    id="qrEmailInput"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="correo@ejemplo.com"
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-[13px] font-semibold placeholder:text-slate-400 focus:outline-none focus:border-[#532C8C]"
                  />
                </div>
              </div>

              {/* ============================================================
                  SECCIÓN 2: DECLARACIÓN DE SALUD
                 ============================================================ */}
              <div className="bg-teal-50/40 border border-teal-100 rounded-2xl p-3.5 space-y-3.5">
                <div className="flex items-center gap-2 border-b border-teal-100 pb-2">
                  <span className="material-symbols-outlined text-[18px] text-[#00A896]">medical_information</span>
                  <h4 className="font-extrabold text-[13px] text-[#008677] uppercase tracking-wide">
                    Declaración de salud
                  </h4>
                </div>

                {/* 7. Enfermedades persistentes o crónicas */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block">
                    <span className="text-rose-500">*</span> 7. ¿Qué enfermedades persistentes o crónicas le han diagnosticado?
                  </label>
                  <div className="flex flex-col gap-1.5">
                    {CHRONIC_DISEASES.map(disease => {
                      const checked = chronicDiseases.includes(disease);
                      return (
                        <label
                          key={disease}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-[12px] cursor-pointer transition-all ${
                            checked
                              ? 'bg-teal-600 text-white border-teal-600 font-bold'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 font-medium'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleDisease(disease)}
                            className="accent-white w-4 h-4 shrink-0"
                          />
                          <span className="leading-snug">{disease}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* 8. Otra enfermedad */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block">
                    8. Si indicó otra enfermedad persistente o crónica, especifique cuál
                  </label>
                  <input
                    type="text"
                    value={otherDiseaseDetail}
                    onChange={(e) => setOtherDiseaseDetail(e.target.value)}
                    placeholder="Opcional: especifica cuál enfermedad"
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-[13px] font-medium placeholder:text-slate-400 focus:outline-none focus:border-[#00A896]"
                  />
                </div>

                {/* 9. Cirugías */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block">
                    <span className="text-rose-500">*</span> 9. ¿Se ha sometido a alguna cirugía?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Sí', 'No'].map(opt => (
                      <label
                        key={opt}
                        className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-[12px] cursor-pointer transition-all ${
                          hadSurgery === opt
                            ? 'bg-[#00A896] text-white border-[#00A896] font-bold'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <input
                          type="radio"
                          name="hadSurgery"
                          value={opt}
                          checked={hadSurgery === opt}
                          onChange={() => setHadSurgery(opt)}
                          className="accent-white"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* 10. Detalle de cirugías */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block">
                    10. Indique qué cirugía o cirugías tuvo y, si lo recuerda, el año aproximado
                  </label>
                  <textarea
                    rows={2}
                    value={surgeryDetail}
                    onChange={(e) => setSurgeryDetail(e.target.value)}
                    placeholder="Incluya únicamente la información necesaria para describir sus antecedentes quirúrgicos."
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-[12px] font-medium placeholder:text-slate-400 focus:outline-none focus:border-[#00A896]"
                  />
                </div>

                {/* 11. Medicamentos continuos */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block">
                    <span className="text-rose-500">*</span> 11. ¿Utiliza actualmente medicamentos de forma continua o crónica?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Sí', 'No'].map(opt => (
                      <label
                        key={opt}
                        className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-[12px] cursor-pointer transition-all ${
                          takesChronicMeds === opt
                            ? 'bg-[#00A896] text-white border-[#00A896] font-bold'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <input
                          type="radio"
                          name="takesChronicMeds"
                          value={opt}
                          checked={takesChronicMeds === opt}
                          onChange={() => setTakesChronicMeds(opt)}
                          className="accent-white"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* 12. Nombre y motivo de medicamentos */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block">
                    12. Indique el nombre de los medicamentos y el motivo por el que los utiliza
                  </label>
                  <textarea
                    rows={2}
                    value={chronicMedsDetail}
                    onChange={(e) => setChronicMedsDetail(e.target.value)}
                    placeholder="Puede incluir la dosis si la conoce."
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-[12px] font-medium placeholder:text-slate-400 focus:outline-none focus:border-[#00A896]"
                  />
                </div>

                {/* 13. Estatura y Peso */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block">
                    <span className="text-rose-500">*</span> 13. Estatura y Peso actual
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="relative">
                      <input
                        type="number"
                        min="40"
                        max="250"
                        required
                        value={heightCm}
                        onChange={(e) => setHeightCm(e.target.value)}
                        placeholder="Ej. 172"
                        className="w-full bg-white border border-slate-200 rounded-xl pl-3 pr-10 py-2 text-slate-900 text-[13px] font-semibold focus:outline-none focus:border-[#00A896]"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">cm</span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        min="10"
                        max="350"
                        step="0.1"
                        required
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                        placeholder="Ej. 74"
                        className="w-full bg-white border border-slate-200 rounded-xl pl-3 pr-10 py-2 text-slate-900 text-[13px] font-semibold focus:outline-none focus:border-[#00A896]"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">kg</span>
                    </div>
                  </div>
                </div>

                {/* 14. Otro dato de salud */}
                <div className="space-y-1.5">
                  <label className="text-[12px] font-bold text-slate-800 block">
                    14. ¿Desea añadir algún otro dato de salud relevante para evaluar la solicitud?
                  </label>
                  <textarea
                    rows={2}
                    value={otherHealthNote}
                    onChange={(e) => setOtherHealthNote(e.target.value)}
                    placeholder="Opcional: alergias, observaciones médicas adicionales, etc."
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 text-[12px] font-medium placeholder:text-slate-400 focus:outline-none focus:border-[#00A896]"
                  />
                </div>
              </div>

              {/* ============================================================
                  SECCIÓN 3: CONTACTOS DE EMERGENCIA (OPCIONAL - 3 OPCIONES)
                 ============================================================ */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-[#00A896]">contact_emergency</span>
                    <h4 className="font-extrabold text-[12px] text-slate-800 uppercase tracking-wide">
                      Contactos de Emergencia
                    </h4>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                    Opcional (Hasta 3)
                  </span>
                </div>

                {emergencyContacts.map((contact, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white p-2.5 rounded-xl border border-slate-200">
                    <input
                      type="text"
                      value={contact.name}
                      onChange={(e) => updateEmergencyContact(idx, 'name', e.target.value)}
                      placeholder={`Contacto ${idx + 1}: Nombre y parentesco`}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900 text-[12px] font-medium focus:outline-none focus:border-[#00A896]"
                    />
                    <input
                      type="tel"
                      value={contact.phone}
                      onChange={(e) => updateEmergencyContact(idx, 'phone', e.target.value)}
                      placeholder={`Teléfono ${idx + 1} (Opcional)`}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900 text-[12px] font-medium focus:outline-none focus:border-[#00A896]"
                    />
                  </div>
                ))}
              </div>

              {formError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-[12px] font-bold px-3 py-2 rounded-xl">
                  {formError}
                </div>
              )}

              {/* Botón CONTINUAR Y ACTIVAR */}
              <button
                type="submit"
                disabled={loading}
                className="mt-1 w-full bg-[#00A896] hover:bg-[#008677] active:scale-[0.98] text-white font-extrabold text-[13px] py-3.5 rounded-xl flex items-center justify-center gap-2 uppercase tracking-wider shadow-md transition-all cursor-pointer disabled:opacity-80 disabled:cursor-not-allowed"
              >
                <span className={`material-symbols-outlined text-[19px] ${loading ? 'animate-spin' : ''}`}>
                  {loading ? 'sync' : 'verified_user'}
                </span>
                <span>{loading ? 'Verificando SKU y vinculando...' : 'CONTINUAR Y ACTIVAR'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full text-slate-500 hover:text-slate-800 text-[12px] font-semibold py-1.5 transition-colors cursor-pointer text-center"
              >
                Hacerlo más tarde
              </button>
            </form>

            {/* Footer con Aviso de Protección de Datos */}
            <div className="mt-2 pt-2.5 border-t border-slate-100 flex items-center justify-center gap-1.5 text-slate-400 text-[11px] text-center leading-tight">
              <span className="material-symbols-outlined text-[14px] text-slate-500 shrink-0">lock</span>
              <span>Tus datos están protegidos y vinculados a tu código SKU oficial de Escudo Vial.</span>
            </div>
          </div>
        ) : (
          /* VISTA 2: Confirmación y Éxito de Activación */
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
              ¡QR Activado con Éxito!
            </h3>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 mt-3 w-full text-left space-y-2">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">SKU Vinculado</span>
                <span className="text-[12px] font-extrabold font-mono text-[#532C8C] bg-purple-50 px-2 py-0.5 rounded border border-purple-100">
                  {effectiveSku}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Titular</span>
                <span className="text-[12px] font-bold text-slate-800">
                  {currentQr?.holder?.name || [firstName, lastName1, lastName2].filter(Boolean).join(' ')}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Teléfono</span>
                <span className="text-[12px] font-bold text-slate-800">
                  {currentQr?.holder?.phone || `${phoneCountry} ${phone}`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Estado</span>
                <span className="text-[11px] font-extrabold text-teal-600 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[15px]">verified</span> Cobertura 24/7
                </span>
              </div>
            </div>

            <p className="text-slate-600 text-[12px] mt-3 leading-snug">
              Tu sticker físico ha sido vinculado satisfactoriamente. En caso de incidente, cualquier persona u operador podrá socorrerte escaneando tu código.
            </p>

            <button
              type="button"
              onClick={onClose}
              className="mt-4 w-full bg-[#00A896] hover:bg-[#008677] active:scale-[0.98] text-white font-extrabold text-[13px] py-3 rounded-xl flex items-center justify-center gap-2 uppercase tracking-wider shadow-md transition-all cursor-pointer"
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
