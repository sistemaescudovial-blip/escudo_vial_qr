import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ClientDetailModal, ClientEditModal } from './ClientModals';
import {
  Users,
  Search,
  Eye,
  Edit3,
  Trash2,
  Phone,
  Mail,
  HeartPulse,
  AlertTriangle
} from 'lucide-react';

export default function ClientsManagerView({ searchQuery = '' }) {
  const { qrList, updateQrHolder, unlinkClientFromQr, deleteQr } = useApp();

  const [localSearch, setLocalSearch] = useState('');
  const [healthFilter, setHealthFilter] = useState('all'); // 'all' | 'diseases' | 'surgery' | 'meds'
  const [viewingClient, setViewingClient] = useState(null);
  const [editingClient, setEditingClient] = useState(null);
  const [deletingClient, setDeletingClient] = useState(null);

  const clients = useMemo(() => {
    return qrList.filter(q => q.status === 'active' || (q.holder && q.holder.name));
  }, [qrList]);

  const effectiveSearch = (localSearch || searchQuery || '').trim().toLowerCase();

  const filteredClients = useMemo(() => {
    return clients.filter(q => {
      const h = q.holder || {};

      if (healthFilter === 'diseases') {
        const diseases = Array.isArray(h.chronicDiseases) ? h.chronicDiseases : [];
        const hasDisease = diseases.some(d => d && d !== 'Ninguna de las anteriores');
        if (!hasDisease && !h.otherDiseaseDetail) return false;
      } else if (healthFilter === 'surgery') {
        if (h.hadSurgery !== 'Sí') return false;
      } else if (healthFilter === 'meds') {
        if (h.takesChronicMeds !== 'Sí') return false;
      }

      if (!effectiveSearch) return true;

      const haystack = [
        q.sku,
        h.name,
        h.phone,
        h.email,
        h.occupation,
        h.ageGroup,
        h.customAge,
        ...(Array.isArray(h.chronicDiseases) ? h.chronicDiseases : []),
        h.otherDiseaseDetail,
        h.surgeryDetail,
        h.chronicMedsDetail
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(effectiveSearch);
    });
  }, [clients, healthFilter, effectiveSearch]);

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Cabecera y Buscador */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-purple-50 text-[#532C8C] flex items-center justify-center border border-purple-100 shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  Gestión de Clientes
                </h2>
                <span className="bg-[#532C8C] text-white text-xs font-extrabold px-2.5 py-0.5 rounded-full">
                  {clients.length}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Busca, consulta, modifica o elimina las fichas personales y médicas de tus clientes vinculados.
              </p>
            </div>
          </div>

          {/* Buscador dedicado */}
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Buscar por nombre, SKU, teléfono, correo..."
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-2.5 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#532C8C] focus:bg-white transition-all"
            />
          </div>
        </div>

        {/* Filtros rápidos de salud */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          {[
            { id: 'all', label: `Todos los Clientes (${clients.length})` },
            { id: 'diseases', label: 'Con Enfermedades Crónicas' },
            { id: 'surgery', label: 'Con Cirugías Previas' },
            { id: 'meds', label: 'Medicamentos Continuos' }
          ].map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => setHealthFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                healthFilter === f.id
                  ? 'bg-[#532C8C] text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabla de Clientes */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        {filteredClients.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center gap-2">
            <Users className="w-10 h-10 text-slate-300" />
            <p className="font-bold text-slate-700 text-sm">
              No hay clientes registrados que coincidan con tu búsqueda
            </p>
            <p className="text-xs text-slate-400 max-w-md">
              Cuando una persona escanee un sticker nuevo y complete su formulario de vinculación, aparecerá automáticamente aquí con todos sus datos.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">SKU</th>
                  <th className="py-3.5 px-4">Cliente</th>
                  <th className="py-3.5 px-4">Contacto</th>
                  <th className="py-3.5 px-4">Salud (Resumen)</th>
                  <th className="py-3.5 px-4">Emergencia</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredClients.map(q => {
                  const h = q.holder || {};
                  const ageText = h.ageGroup === 'Solo colocar la edad' && h.customAge
                    ? `${h.customAge} años`
                    : (h.ageGroup || '—');
                  const diseases = Array.isArray(h.chronicDiseases)
                    ? h.chronicDiseases.filter(d => d !== 'Ninguna de las anteriores')
                    : [];
                  const contacts = Array.isArray(h.emergencyContacts)
                    ? h.emergencyContacts
                    : (h.emergencyContactName || h.emergencyContactPhone ? [{ name: h.emergencyContactName, phone: h.emergencyContactPhone }] : []);

                  return (
                    <tr key={q.sku} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 align-top">
                        <span className="font-mono font-extrabold text-[#532C8C] bg-purple-50 border border-purple-100 px-2 py-1 rounded-lg text-xs inline-block">
                          {q.sku}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="font-extrabold text-slate-900 text-sm">
                          {h.name || 'Sin nombre'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span>{h.gender || '—'}</span>
                          <span>•</span>
                          <span>{ageText}</span>
                          {h.occupation && (
                            <>
                              <span>•</span>
                              <span className="text-slate-600 font-medium">{h.occupation}</span>
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top space-y-1">
                        <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-800">
                          <Phone className="w-3 h-3 text-[#00A896] shrink-0" />
                          <span>{h.phone || 'Sin teléfono'}</span>
                        </div>
                        {h.email && (
                          <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                            <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[180px]">{h.email}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="flex flex-wrap gap-1">
                          {(h.heightCm || h.weightKg) && (
                            <span className="bg-slate-100 text-slate-700 font-mono font-bold px-2 py-0.5 rounded-md text-[10px]">
                              {h.heightCm || '—'}cm / {h.weightKg || '—'}kg
                            </span>
                          )}
                          {diseases.length > 0 && (
                            <span className="bg-rose-50 text-rose-700 border border-rose-200 font-bold px-2 py-0.5 rounded-md text-[10px] inline-flex items-center gap-1">
                              <HeartPulse className="w-3 h-3" />
                              {diseases.length} {diseases.length === 1 ? 'condición' : 'condiciones'}
                            </span>
                          )}
                          {h.hadSurgery === 'Sí' && (
                            <span className="bg-amber-50 text-amber-800 border border-amber-200 font-bold px-2 py-0.5 rounded-md text-[10px]">
                              Cirugía: Sí
                            </span>
                          )}
                          {h.takesChronicMeds === 'Sí' && (
                            <span className="bg-blue-50 text-blue-700 border border-blue-200 font-bold px-2 py-0.5 rounded-md text-[10px]">
                              Medicamentos: Sí
                            </span>
                          )}
                          {!h.heightCm && !h.weightKg && diseases.length === 0 && h.hadSurgery !== 'Sí' && h.takesChronicMeds !== 'Sí' && (
                            <span className="text-[11px] text-slate-400 italic">Sin observaciones</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        {contacts.length > 0 ? (
                          <span className="bg-teal-50 text-[#008677] border border-teal-200 font-bold px-2 py-0.5 rounded-md text-[11px] inline-block">
                            {contacts.length} {contacts.length === 1 ? 'contacto' : 'contactos'}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Opcional (0)</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingClient(q)}
                            title="Ver Ficha Completa"
                            className="p-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#532C8C] transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingClient(q)}
                            title="Modificar Cliente"
                            className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-600 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingClient(q)}
                            title="Eliminar / Desvincular Cliente"
                            className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Ver Ficha Completa */}
      <ClientDetailModal
        qr={viewingClient}
        onClose={() => setViewingClient(null)}
        onEdit={(q) => {
          setViewingClient(null);
          setEditingClient(q);
        }}
      />

      {/* Modal Editar Cliente */}
      <ClientEditModal
        qr={editingClient}
        onClose={() => setEditingClient(null)}
        onSave={async (sku, data) => {
          await updateQrHolder(sku, data);
        }}
      />

      {/* Modal Confirmar Borrado / Desvinculación */}
      {deletingClient && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeletingClient(null);
          }}
        >
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-rose-100 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Gestionar Eliminación ({deletingClient.sku})
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Cliente: <strong className="text-slate-800">{deletingClient.holder?.name || 'Sin nombre'}</strong>. Elige qué deseas hacer:
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={async () => {
                  await unlinkClientFromQr(deletingClient.sku);
                  setDeletingClient(null);
                }}
                className="w-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-extrabold text-xs py-3 px-4 rounded-xl text-left transition-all cursor-pointer"
              >
                <span className="block">1. Borrar solo datos del cliente (Conservar sticker)</span>
                <span className="text-[11px] font-medium text-amber-700 block mt-0.5">
                  Limpia todos los datos personales/médicos y deja el QR disponible en stock para volver a vincularlo.
                </span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  await deleteQr(deletingClient.sku);
                  setDeletingClient(null);
                }}
                className="w-full bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs py-3 px-4 rounded-xl text-left transition-all cursor-pointer shadow-sm"
              >
                <span className="block">2. Eliminar cliente y código QR por completo</span>
                <span className="text-[11px] font-medium text-rose-100 block mt-0.5">
                  Borra definitivamente todo el registro de la base de datos.
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDeletingClient(null)}
              className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-2.5 rounded-xl transition-all cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
