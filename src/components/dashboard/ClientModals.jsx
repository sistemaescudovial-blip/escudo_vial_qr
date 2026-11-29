import React, { useState, useEffect } from 'react';
import { CheckCircle2, Edit3, Phone, Smartphone } from 'lucide-react';

export const AGE_GROUPS = [
  'Menos de 18 años',
  '18–25 años',
  '26–35 años',
  '36–45 años',
  '46–55 años',
  '56–65 años',
  '66 años o más',
  'Solo colocar la edad'
];

export const OCCUPATIONS = [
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

export const CHRONIC_DISEASES = [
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

/**
 * Modal de solo lectura con la ficha completa del cliente (14 preguntas + 3 contactos de emergencia).
 */
export function ClientDetailModal({
  qr,
  onClose,
  onEdit,
  onViewTroquel,
  baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
}) {
  if (!qr) return null;

  const h = qr.holder || {};
  const ageDisplay = h.ageGroup === 'Solo colocar la edad' && h.customAge
    ? `${h.customAge} años`
    : (h.ageGroup || 'No especificado');
  const diseases = Array.isArray(h.chronicDiseases) && h.chronicDiseases.length > 0
    ? h.chronicDiseases
    : [];
  const contacts = Array.isArray(h.emergencyContacts) && h.emergencyContacts.length > 0
    ? h.emergencyContacts
    : (h.emergencyContactName || h.emergencyContactPhone
        ? [{ name: h.emergencyContactName, phone: h.emergencyContactPhone }]
        : []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl relative border border-emerald-100 animate-in zoom-in-95 duration-200 flex flex-col gap-4">
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-extrabold text-slate-900 leading-tight">
                  Ficha Completa del Cliente
                </h3>
                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase">
                  Activo 24/7
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                Sticker SKU: <span className="font-bold text-[#532C8C]">{qr.sku}</span>
              </p>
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

        <div className="space-y-3 text-xs">
          {/* SECCIÓN 1: DATOS PERSONALES */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-200/70 pb-2 gap-2">
              <span className="text-[10px] font-extrabold text-[#532C8C] uppercase tracking-wider">1. Datos Personales y Contacto</span>
              <span className="font-extrabold text-slate-900 text-sm text-right">
                {h.name || 'Usuario Escudo Vial'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 border-b border-slate-200/70 pb-2">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Edad / Grupo</span>
                <span className="font-bold text-slate-800 text-xs mt-0.5 block">{ageDisplay}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Sexo</span>
                <span className="font-bold text-slate-800 text-xs mt-0.5 block">{h.gender || 'No especificado'}</span>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Ocupación</span>
                <span className="font-bold text-slate-800 text-xs mt-0.5 block">{h.occupation || 'No especificada'}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Teléfono de Contacto</span>
                <span className="font-semibold text-slate-800 font-mono text-xs mt-0.5 block">
                  {h.phone || 'Sin número'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Correo Electrónico</span>
                <span className="font-semibold text-slate-800 text-xs mt-0.5 block break-all">
                  {h.email || 'No especificado'}
                </span>
              </div>
            </div>
          </div>

          {/* SECCIÓN 2: DECLARACIÓN DE SALUD */}
          <div className="bg-purple-50/50 p-3.5 rounded-2xl border border-purple-200/80 space-y-2.5">
            <div className="flex items-center justify-between border-b border-purple-200/60 pb-1.5">
              <span className="text-[10px] font-extrabold text-[#532C8C] uppercase tracking-wider">
                2. Declaración de Salud (Uso Interno)
              </span>
              {(h.heightCm || h.weightKg) && (
                <span className="font-mono font-extrabold text-[#532C8C] bg-white px-2 py-0.5 rounded-lg border border-purple-200 text-[11px]">
                  {h.heightCm ? `${h.heightCm} cm` : '—'} · {h.weightKg ? `${h.weightKg} kg` : '—'}
                </span>
              )}
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Enfermedades persistentes o crónicas
              </span>
              {diseases.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {diseases.map(d => (
                    <span key={d} className="bg-white border border-purple-200 text-slate-800 font-semibold px-2 py-0.5 rounded-lg text-[11px]">
                      {d}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-slate-500 italic">No registradas</span>
              )}
              {h.otherDiseaseDetail && (
                <p className="mt-1 text-slate-700 bg-white/80 p-2 rounded-lg border border-purple-100">
                  <strong>Otra enfermedad:</strong> {h.otherDiseaseDetail}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-purple-200/50 pt-2">
              <div className="bg-white p-2.5 rounded-xl border border-purple-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">¿Cirugías previas?</span>
                <span className="font-extrabold text-slate-900">{h.hadSurgery || 'No especificado'}</span>
                {h.surgeryDetail && (
                  <p className="text-[11px] text-slate-600 mt-1 leading-snug">{h.surgeryDetail}</p>
                )}
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-purple-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">¿Medicamentos continuos?</span>
                <span className="font-extrabold text-slate-900">{h.takesChronicMeds || 'No especificado'}</span>
                {h.chronicMedsDetail && (
                  <p className="text-[11px] text-slate-600 mt-1 leading-snug">{h.chronicMedsDetail}</p>
                )}
              </div>
            </div>

            {h.otherHealthNote && (
              <div className="bg-white p-2.5 rounded-xl border border-purple-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Otros datos de salud relevantes</span>
                <p className="text-[11px] text-slate-700 mt-0.5 leading-snug">{h.otherHealthNote}</p>
              </div>
            )}
          </div>

          {/* SECCIÓN 3: CONTACTOS DE EMERGENCIA */}
          <div className="bg-teal-50 p-3.5 rounded-2xl border border-teal-100 space-y-2">
            <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider block">
              3. Contactos de Emergencia
            </span>
            {contacts.length > 0 ? (
              <div className="space-y-1.5">
                {contacts.map((c, idx) => (
                  <div key={idx} className="bg-white p-2.5 rounded-xl border border-teal-100 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-slate-900 text-xs">
                        {idx + 1}. {c.name || 'Sin nombre'}
                      </div>
                      <div className="text-[11px] text-teal-800 font-mono mt-0.5">
                        {c.phone || 'Sin teléfono'}
                      </div>
                    </div>
                    {c.phone && (
                      <a
                        href={`tel:${c.phone}`}
                        className="bg-[#00A896] hover:bg-[#008677] text-white font-extrabold text-[11px] py-1.5 px-2.5 rounded-lg flex items-center gap-1 shadow-xs transition-all shrink-0"
                      >
                        <Phone className="w-3 h-3" />
                        <span>Llamar</span>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-[11px] text-teal-700/80 italic block">No se registraron contactos de emergencia.</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap">
          <a
            href={`${baseUrl}/v/${qr.sku}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 bg-[#532C8C] hover:bg-[#432172] text-white font-extrabold text-xs py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-sm"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Abrir Botón S.O.S</span>
          </a>

          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(qr)}
              className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-extrabold text-xs py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editar Ficha</span>
            </button>
          )}

          {onViewTroquel && (
            <button
              type="button"
              onClick={() => onViewTroquel(qr)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-2.5 px-3.5 rounded-xl transition-all cursor-pointer"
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
 * Modal de edición completa de la ficha del cliente (14 preguntas + 3 contactos de emergencia).
 */
export function ClientEditModal({ qr, onClose, onSave }) {
  const [firstName, setFirstName] = useState('');
  const [lastName1, setLastName1] = useState('');
  const [lastName2, setLastName2] = useState('');
  const [ageGroup, setAgeGroup] = useState('');
  const [customAge, setCustomAge] = useState('');
  const [gender, setGender] = useState('');
  const [occupation, setOccupation] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const [chronicDiseases, setChronicDiseases] = useState([]);
  const [otherDiseaseDetail, setOtherDiseaseDetail] = useState('');
  const [hadSurgery, setHadSurgery] = useState('');
  const [surgeryDetail, setSurgeryDetail] = useState('');
  const [takesChronicMeds, setTakesChronicMeds] = useState('');
  const [chronicMedsDetail, setChronicMedsDetail] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [otherHealthNote, setOtherHealthNote] = useState('');

  const [emergencyContacts, setEmergencyContacts] = useState([
    { name: '', phone: '' },
    { name: '', phone: '' },
    { name: '', phone: '' }
  ]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (qr) {
      const h = qr.holder || {};
      if (h.firstName || h.lastName1) {
        setFirstName(h.firstName || '');
        setLastName1(h.lastName1 || '');
        setLastName2(h.lastName2 || '');
      } else {
        const parts = (h.name || '').trim().split(/\s+/);
        setFirstName(parts[0] || '');
        setLastName1(parts[1] || '');
        setLastName2(parts.slice(2).join(' ') || '');
      }
      setAgeGroup(h.ageGroup || '');
      setCustomAge(h.customAge || '');
      setGender(h.gender || '');
      setOccupation(h.occupation || '');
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

      const existing = Array.isArray(h.emergencyContacts) && h.emergencyContacts.length > 0
        ? h.emergencyContacts
        : (h.emergencyContactName || h.emergencyContactPhone
            ? [{ name: h.emergencyContactName || '', phone: h.emergencyContactPhone || '' }]
            : []);
      setEmergencyContacts([0, 1, 2].map(i => ({
        name: existing[i]?.name || '',
        phone: existing[i]?.phone || ''
      })));
    }
  }, [qr]);

  if (!qr) return null;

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

  const updateContact = (index, field, val) => {
    setEmergencyContacts(prev => prev.map((c, i) => (i === index ? { ...c, [field]: val } : c)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const fullName = [firstName.trim(), lastName1.trim(), lastName2.trim()].filter(Boolean).join(' ') || 'Usuario Escudo Vial';
    const validContacts = emergencyContacts.filter(c => c.name.trim() || c.phone.trim());
    const first = validContacts[0] || {};

    await onSave(qr.sku, {
      name: fullName,
      firstName: firstName.trim(),
      lastName1: lastName1.trim(),
      lastName2: lastName2.trim(),
      ageGroup,
      customAge: ageGroup === 'Solo colocar la edad' ? String(customAge).trim() : '',
      gender,
      occupation,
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
      emergencyContacts: validContacts,
      emergencyContactName: first.name || '',
      emergencyContactPhone: first.phone || ''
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
        className="bg-white rounded-3xl p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl relative border border-blue-100 animate-in zoom-in-95 duration-200 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-900">Editar Ficha del Cliente</h3>
                <span className="bg-purple-50 text-[#532C8C] border border-purple-200 text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-md">
                  {qr.sku}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Modifica los datos personales, ficha médica y contactos de emergencia.</p>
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

        {/* SECCIÓN 1: DATOS PERSONALES */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
          <span className="text-[11px] font-extrabold text-[#532C8C] uppercase tracking-wider block">
            1. Datos Personales y Contacto
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Nombre *</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Primer Apellido *</label>
              <input
                type="text"
                required
                value={lastName1}
                onChange={(e) => setLastName1(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Segundo Apellido</label>
              <input
                type="text"
                value={lastName2}
                onChange={(e) => setLastName2(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Grupo de Edad</label>
              <select
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
              >
                <option value="">Selecciona...</option>
                {AGE_GROUPS.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
              {ageGroup === 'Solo colocar la edad' && (
                <input
                  type="number"
                  min="1"
                  max="120"
                  placeholder="Edad exacta"
                  value={customAge}
                  onChange={(e) => setCustomAge(e.target.value)}
                  className="w-full mt-1.5 bg-white border border-blue-200 rounded-xl px-3 py-1.5 text-slate-900 font-semibold"
                />
              )}
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Sexo</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
              >
                <option value="">Selecciona...</option>
                <option value="Masculino">Masculino</option>
                <option value="Femenino">Femenino</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-700 block mb-1">Ocupación o Actividad Principal</label>
            <select
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
            >
              <option value="">Selecciona...</option>
              {OCCUPATIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Teléfono de Contacto</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono font-semibold focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Correo Electrónico</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </div>

        {/* SECCIÓN 2: DECLARACIÓN DE SALUD */}
        <div className="bg-purple-50/40 p-4 rounded-2xl border border-purple-200 space-y-3 text-xs">
          <span className="text-[11px] font-extrabold text-[#532C8C] uppercase tracking-wider block">
            2. Declaración de Salud
          </span>

          <div>
            <label className="text-[11px] font-bold text-slate-700 block mb-1.5">Enfermedades persistentes o crónicas</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {CHRONIC_DISEASES.map(disease => {
                const checked = chronicDiseases.includes(disease);
                return (
                  <label
                    key={disease}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-[11px] cursor-pointer ${
                      checked ? 'bg-[#532C8C] text-white border-[#532C8C] font-bold' : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDisease(disease)}
                      className="accent-white"
                    />
                    <span className="leading-tight">{disease}</span>
                  </label>
                );
              })}
            </div>
            <input
              type="text"
              value={otherDiseaseDetail}
              onChange={(e) => setOtherDiseaseDetail(e.target.value)}
              placeholder="Si indicó otra enfermedad, especifique cuál..."
              className="w-full mt-2 bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">¿Cirugías previas?</label>
              <select
                value={hadSurgery}
                onChange={(e) => setHadSurgery(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold"
              >
                <option value="">Selecciona...</option>
                <option value="Sí">Sí</option>
                <option value="No">No</option>
              </select>
              <textarea
                rows={2}
                value={surgeryDetail}
                onChange={(e) => setSurgeryDetail(e.target.value)}
                placeholder="Detalle de cirugías y año..."
                className="w-full mt-1.5 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-slate-900"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">¿Medicamentos continuos?</label>
              <select
                value={takesChronicMeds}
                onChange={(e) => setTakesChronicMeds(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold"
              >
                <option value="">Selecciona...</option>
                <option value="Sí">Sí</option>
                <option value="No">No</option>
              </select>
              <textarea
                rows={2}
                value={chronicMedsDetail}
                onChange={(e) => setChronicMedsDetail(e.target.value)}
                placeholder="Nombre, motivo y dosis..."
                className="w-full mt-1.5 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Estatura (cm)</label>
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono font-semibold"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Peso actual (kg)</label>
              <input
                type="number"
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-700 block mb-1">Otro dato de salud relevante</label>
            <textarea
              rows={2}
              value={otherHealthNote}
              onChange={(e) => setOtherHealthNote(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
            />
          </div>
        </div>

        {/* SECCIÓN 3: CONTACTOS DE EMERGENCIA */}
        <div className="bg-teal-50 p-4 rounded-2xl border border-teal-100 space-y-2 text-xs">
          <span className="text-[11px] font-bold text-teal-800 uppercase tracking-wider block">
            3. Contactos de Emergencia (Opcional — hasta 3)
          </span>
          {emergencyContacts.map((c, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={c.name}
                onChange={(e) => updateContact(idx, 'name', e.target.value)}
                placeholder={`Contacto ${idx + 1}: Nombre`}
                className="w-full bg-white border border-teal-200 rounded-xl px-3 py-2 text-slate-900 font-semibold"
              />
              <input
                type="tel"
                value={c.phone}
                onChange={(e) => updateContact(idx, 'phone', e.target.value)}
                placeholder={`Teléfono ${idx + 1}`}
                className="w-full bg-white border border-teal-200 rounded-xl px-3 py-2 text-slate-900 font-mono font-semibold"
              />
            </div>
          ))}
        </div>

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
