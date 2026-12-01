import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ClientDetailModal, ClientEditModal } from './ClientModals';
import { calculateAgeFromBirthDate } from '../../utils/profileHelpers';
import {
  Users,
  Search,
  Eye,
  Edit3,
  Trash2,
  Phone,
  ShieldAlert,
  AlertTriangle,
  FileText
} from 'lucide-react';

export default function ClientsManagerView({ searchQuery = '' }) {
  const { qrList, updateQrHolder, unlinkClientFromQr, deleteQr } = useApp();

  const [localSearch, setLocalSearch] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all' | 'alerts' | 'dnr' | 'docs'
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

      if (filterType === 'alerts') {
        const hasAllergy = h.allergies && h.allergies.toLowerCase() !== 'ninguna';
        const hasCond = h.chronicConditions && h.chronicConditions.toLowerCase() !== 'ninguna';
        if (!hasAllergy && !hasCond) return false;
      } else if (filterType === 'dnr') {
        if (!h.dnr && !h.transfusionRestriction) return false;
      } else if (filterType === 'docs') {
        if (!Array.isArray(h.documents) || h.documents.length === 0) return false;
      }

      if (!effectiveSearch) return true;

      const haystack = [
        q.sku,
        h.name,
        h.cedula,
        h.bloodType,
        h.phone,
        h.insuranceCompany,
        h.insurancePolicyNumber,
        h.allergies,
        h.chronicConditions,
        h.medications
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(effectiveSearch);
    });
  }, [clients, filterType, effectiveSearch]);

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Cabecera y Buscador */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  Gestión de Clientes
                </h2>
                <span className="bg-blue-600 text-white text-xs font-extrabold px-2.5 py-0.5 rounded-full">
                  {clients.length}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Busca, consulta, modifica, completa o elimina la ficha médica, seguro y documentos de tus clientes.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Buscar por nombre, DNI, SKU, sangre, póliza..."
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-2.5 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white transition-all"
            />
          </div>
        </div>

        {/* Filtros rápidos */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          {[
            { id: 'all', label: `Todos los Clientes (${clients.length})` },
            { id: 'alerts', label: 'Con Alergias o Condiciones' },
            { id: 'dnr', label: 'Directivas (DNR / Transfusión)' },
            { id: 'docs', label: 'Con Documentos en Bóveda' }
          ].map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterType(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                filterType === f.id
                  ? 'bg-blue-600 text-white shadow-xs'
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
              Cuando una persona escanee un sticker nuevo y complete su ficha médica de activación, aparecerá automáticamente aquí.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">SKU / Sangre</th>
                  <th className="py-3.5 px-4">Cliente / DNI</th>
                  <th className="py-3.5 px-4">Alertas Clínicas</th>
                  <th className="py-3.5 px-4">Seguro / Póliza</th>
                  <th className="py-3.5 px-4">Contactos / Bóveda</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredClients.map(q => {
                  const h = q.holder || {};
                  const age = calculateAgeFromBirthDate(h.birthDate);
                  const contactsCount = Array.isArray(h.emergencyContacts) ? h.emergencyContacts.length : (h.phone ? 1 : 0);
                  const docsCount = Array.isArray(h.documents) ? h.documents.length : 0;

                  return (
                    <tr key={q.sku} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold text-[#4B2C84] bg-purple-50 border border-purple-100 px-2 py-1 rounded-lg text-xs">
                            {q.sku}
                          </span>
                          <span className="font-black text-rose-700 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg text-xs">
                            {h.bloodType || 'O+'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-2.5">
                          {h.photoUrl && (
                            <img src={h.photoUrl} alt={h.name} className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0" />
                          )}
                          <div>
                            <div className="font-extrabold text-slate-900 text-sm">
                              {h.name || 'Sin nombre'}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {h.cedula ? `DNI: ${h.cedula}` : 'Sin DNI'}
                              {age !== null ? ` • ${age} años` : ''}
                              {h.gender ? ` • ${h.gender}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="flex flex-wrap gap-1">
                          {h.allergies && h.allergies.toLowerCase() !== 'ninguna' && (
                            <span className="bg-rose-50 text-rose-700 border border-rose-200 font-bold px-2 py-0.5 rounded-md text-[10px] inline-flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3" />
                              Alergia: {h.allergies}
                            </span>
                          )}
                          {h.chronicConditions && h.chronicConditions.toLowerCase() !== 'ninguna' && (
                            <span className="bg-blue-50 text-blue-700 border border-blue-200 font-bold px-2 py-0.5 rounded-md text-[10px]">
                              {h.chronicConditions}
                            </span>
                          )}
                          {h.dnr && (
                            <span className="bg-rose-100 text-rose-800 font-extrabold px-2 py-0.5 rounded-md text-[10px]">
                              DNR
                            </span>
                          )}
                          {h.organDonor && (
                            <span className="bg-sky-50 text-sky-700 border border-sky-200 font-bold px-2 py-0.5 rounded-md text-[10px]">
                              Donante
                            </span>
                          )}
                          {(!h.allergies || h.allergies.toLowerCase() === 'ninguna') &&
                            (!h.chronicConditions || h.chronicConditions.toLowerCase() === 'ninguna') &&
                            !h.dnr && !h.organDonor && (
                              <span className="text-[11px] text-slate-400 italic">Sin alertas</span>
                            )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        {h.insuranceCompany || h.insurancePolicyNumber ? (
                          <div>
                            <div className="font-bold text-slate-800">{h.insuranceCompany || 'Seguro'}</div>
                            {h.insurancePolicyNumber && (
                              <div className="font-mono text-[11px] text-slate-500">N° {h.insurancePolicyNumber}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No registrado</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top space-y-1">
                        <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                          <Phone className="w-3 h-3 text-blue-600 shrink-0" />
                          <span>{contactsCount} {contactsCount === 1 ? 'contacto' : 'contactos'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                          <FileText className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{docsCount} {docsCount === 1 ? 'documento' : 'documentos'}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingClient(q)}
                            title="Ver Ficha Completa"
                            className="p-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#4B2C84] transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingClient(q)}
                            title="Modificar / Completar Ficha"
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

      {/* Modal Editar / Completar Cliente */}
      <ClientEditModal
        qr={editingClient}
        onClose={() => setEditingClient(null)}
        onSave={async (sku, data) => {
          await updateQrHolder(sku, data);
        }}
      />

      {/* Modal Confirmar Eliminación */}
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
                  Limpia la ficha médica/personal y devuelve el QR a stock disponible.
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
