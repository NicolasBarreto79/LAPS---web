'use client';

import { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { AnimatedTabs } from '@/components/motion/AnimatedTabs';
import { REGISTRATION_STATUS_LABELS } from '@/config/league';
import {
  deleteChampionship,
  saveSiteContent,
  setChampionshipRegistrationOpen,
  updateRegistrationStatus,
  upsertChampionship,
} from '@/lib/repository';
import { cn, formatArs, formatDateAr, slugify } from '@/lib/utils';
import type {
  Championship,
  ChampionshipStatus,
  RaceClass,
  RegistrationStatus,
  Simulator,
} from '@/types/laps';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 sm:text-sm';

const STATUS_STYLE: Record<RegistrationStatus, string> = {
  pending_review: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-700',
};

interface AdminRegistrationsManagerProps {
  onFlash: (message: string) => void;
}

export function AdminRegistrationsManager({
  onFlash,
}: AdminRegistrationsManagerProps) {
  const { data, refresh } = useLapsStore();

  // Bloque 1: Crear nueva inscripción
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSeason, setNewSeason] = useState(data.siteContent.currentSeason);
  const [newSimulator, setNewSimulator] = useState<Simulator>('rFactor');
  const [newRaceClass, setNewRaceClass] = useState<RaceClass>('C1');
  const [newRaceDay, setNewRaceDay] = useState('Lunes 22:00 hs');
  const [newFee, setNewFee] = useState('15000');
  const [newDescription, setNewDescription] = useState('');

  // Bloque 1: Editar inscripción existente inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editSeason, setEditSeason] = useState('');
  const [editSimulator, setEditSimulator] = useState<Simulator>('rFactor');
  const [editRaceClass, setEditRaceClass] = useState<RaceClass>('C1');
  const [editStatus, setEditStatus] = useState<ChampionshipStatus>('active');
  const [editRaceDay, setEditRaceDay] = useState('');
  const [editFee, setEditFee] = useState('0');
  const [editDescription, setEditDescription] = useState('');

  // Bloque 2: Datos bancarios y links de templates (colapsado por defecto)
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [bankAlias, setBankAlias] = useState(data.siteContent.bankAlias || '');
  const [bankCbu, setBankCbu] = useState(data.siteContent.bankCbu || '');
  const [bankName, setBankName] = useState(data.siteContent.bankName || '');
  const [bankHolder, setBankHolder] = useState(data.siteContent.bankHolder || '');
  const [tplRfactor, setTplRfactor] = useState(
    data.siteContent.skinTemplatesRfactorUrl || ''
  );
  const [tplAms, setTplAms] = useState(data.siteContent.skinTemplatesAmsUrl || '');

  // Bloque 3: Comprobantes y transferencias
  const [regFilter, setRegFilter] = useState<'all' | RegistrationStatus>('all');
  const [noteByRegId, setNoteByRegId] = useState<Record<string, string>>({});

  useEffect(() => {
    setNewSeason((prev) => prev || data.siteContent.currentSeason);
  }, [data.siteContent.currentSeason]);

  useEffect(() => {
    setBankAlias(data.siteContent.bankAlias || '');
    setBankCbu(data.siteContent.bankCbu || '');
    setBankName(data.siteContent.bankName || '');
    setBankHolder(data.siteContent.bankHolder || '');
    setTplRfactor(data.siteContent.skinTemplatesRfactorUrl || '');
    setTplAms(data.siteContent.skinTemplatesAmsUrl || '');
  }, [data.siteContent]);

  const sortedChamps = useMemo(
    () =>
      [...data.championships].sort((a, b) => {
        const aOpen = Number(a.registrationOpen === true && a.status !== 'finished');
        const bOpen = Number(b.registrationOpen === true && b.status !== 'finished');
        if (bOpen !== aOpen) return bOpen - aOpen;
        const numA = parseInt(a.seasonCode.replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(b.seasonCode.replace(/\D/g, ''), 10) || 0;
        return numB - numA;
      }),
    [data.championships]
  );

  const filteredRegs = useMemo(() => {
    if (regFilter === 'all') return data.registrations;
    return data.registrations.filter((r) => r.status === regFilter);
  }, [data.registrations, regFilter]);

  const pendingCount = useMemo(
    () => data.registrations.filter((r) => r.status === 'pending_review').length,
    [data.registrations]
  );

  const resetCreateForm = () => {
    setNewName('');
    setNewSeason(data.siteContent.currentSeason);
    setNewSimulator('rFactor');
    setNewRaceClass('C1');
    setNewRaceDay('Lunes 22:00 hs');
    setNewFee('15000');
    setNewDescription('');
  };

  const handleCreate = async (publishNow: boolean) => {
    const cleanName = newName.trim();
    const cleanSeason = (newSeason.trim() || data.siteContent.currentSeason).toUpperCase();
    if (!cleanName) {
      onFlash('Completá el nombre de la inscripción.');
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const effectiveClass: RaceClass =
      newSimulator === 'Automobilista' ? 'Automobilista' : newRaceClass === 'Automobilista' ? 'C1' : newRaceClass;
    const fee = Math.max(0, Math.round(Number(newFee) || 0));

    const newChamp: Championship = {
      id: `champ-reg-${Date.now()}`,
      slug: slugify(`${cleanName}-${cleanSeason}`),
      name: cleanName,
      seasonCode: cleanSeason,
      simulator: newSimulator,
      raceClass: effectiveClass,
      status: 'active',
      raceDay: newRaceDay.trim() || 'A confirmar',
      startDate: today,
      endDate: today,
      totalRounds: 4,
      entryFeeArs: fee,
      maxDrivers: 28,
      description: newDescription.trim(),
      rulesSummary: [],
      isPublished: false,
      registrationOpen: publishNow,
      roundTables: {},
    };

    await upsertChampionship(newChamp);
    await refresh();
    resetCreateForm();
    setCreatingOpen(false);
    onFlash(
      publishNow
        ? `"${cleanSeason} — ${cleanName}" creada y publicada en /inscripcion.`
        : `"${cleanSeason} — ${cleanName}" guardada como borrador (oculta).`
    );
  };

  const startEdit = (champ: Championship) => {
    if (editingId === champ.id) {
      setEditingId(null);
      return;
    }
    setCreatingOpen(false);
    setEditingId(champ.id);
    setEditName(champ.name);
    setEditSeason(champ.seasonCode);
    setEditSimulator(champ.simulator);
    setEditRaceClass(champ.raceClass);
    setEditStatus(champ.status);
    setEditRaceDay(champ.raceDay);
    setEditFee(String(champ.entryFeeArs));
    setEditDescription(champ.description || '');
  };

  const handleSaveEdit = async (champ: Championship, publishNow: boolean) => {
    const cleanName = editName.trim();
    const cleanSeason = (editSeason.trim() || champ.seasonCode).toUpperCase();
    if (!cleanName) {
      onFlash('El nombre no puede estar vacío.');
      return;
    }

    const effectiveClass: RaceClass =
      editSimulator === 'Automobilista'
        ? 'Automobilista'
        : editRaceClass === 'Automobilista'
          ? 'C1'
          : editRaceClass;
    const nextStatus: ChampionshipStatus =
      publishNow && editStatus === 'finished' ? 'active' : editStatus;
    const nextOpen = publishNow ? true : champ.registrationOpen;

    await upsertChampionship({
      ...champ,
      name: cleanName,
      seasonCode: cleanSeason,
      slug: champ.slug || slugify(`${cleanName}-${cleanSeason}`),
      simulator: editSimulator,
      raceClass: effectiveClass,
      status: nextStatus,
      raceDay: editRaceDay.trim() || 'A confirmar',
      entryFeeArs: Math.max(0, Math.round(Number(editFee) || 0)),
      description: editDescription.trim(),
      registrationOpen: nextOpen,
    });
    await refresh();
    setEditingId(null);
    onFlash(
      publishNow
        ? `"${cleanSeason} — ${cleanName}" actualizada y publicada en /inscripcion.`
        : `"${cleanSeason} — ${cleanName}" actualizada.`
    );
  };

  const handleToggleOpen = async (champ: Championship) => {
    const nextOpen = !(champ.registrationOpen === true && champ.status !== 'finished');
    setChampionshipRegistrationOpen(champ.id, nextOpen);
    await refresh();
    onFlash(
      nextOpen
        ? `"${champ.seasonCode} — ${champ.name}" publicada en /inscripcion.`
        : `"${champ.seasonCode} — ${champ.name}" ocultada de /inscripcion.`
    );
  };

  const handleDeleteChamp = async (champ: Championship) => {
    const ok = window.confirm(
      `¿Eliminar "${champ.seasonCode} — ${champ.name}"? Esta acción no se puede deshacer.`
    );
    if (!ok) return;
    await deleteChampionship(champ.id);
    if (editingId === champ.id) setEditingId(null);
    await refresh();
    onFlash(`"${champ.seasonCode} — ${champ.name}" eliminada.`);
  };

  const handleSavePaymentAndTemplates = async () => {
    const { saved } = saveSiteContent({
      ...data.siteContent,
      bankAlias: bankAlias.trim(),
      bankCbu: bankCbu.trim(),
      bankName: bankName.trim(),
      bankHolder: bankHolder.trim(),
      skinTemplatesRfactorUrl: tplRfactor.trim(),
      skinTemplatesAmsUrl: tplAms.trim(),
    });
    await refresh();
    onFlash(
      saved
        ? 'Datos de transferencia y templates guardados.'
        : 'No se pudieron guardar los datos.'
    );
  };

  const handleReviewRegistration = async (id: string, status: RegistrationStatus) => {
    const note =
      noteByRegId[id] ??
      (status === 'approved' ? 'Transferencia verificada.' : 'Revisar comprobante.');
    await updateRegistrationStatus(id, status, note);
    await refresh();
    onFlash(
      status === 'approved'
        ? 'Transferencia aprobada correctamente.'
        : 'Inscripción marcada como rechazada.'
    );
  };

  return (
    <div className="space-y-5">
      {/* Bloque 1: Inscripciones para pilotos */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Inscripciones para pilotos
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Solo las inscripciones marcadas como <strong>Publicada</strong> aparecen en{' '}
              <code className="font-semibold">/inscripcion</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setCreatingOpen((prev) => !prev);
            }}
            className={cn(
              'shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors',
              creatingOpen
                ? 'border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                : 'bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white hover:opacity-95'
            )}
          >
            {creatingOpen ? 'Cerrar formulario' : '+ Nueva inscripción'}
          </button>
        </div>

        {/* Formulario colapsable de creación */}
        {creatingOpen && (
          <div className="space-y-3 rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0c2348]">
              Nueva inscripción
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">Nombre</span>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej: Clase 1 — Apertura"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">Temporada</span>
                <input
                  type="text"
                  value={newSeason}
                  onChange={(e) => setNewSeason(e.target.value)}
                  placeholder="Ej: T58"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">Plataforma</span>
                <select
                  value={newSimulator}
                  onChange={(e) => {
                    const sim = e.target.value as Simulator;
                    setNewSimulator(sim);
                    setNewRaceClass(sim === 'Automobilista' ? 'Automobilista' : 'C1');
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="rFactor">rFactor</option>
                  <option value="Automobilista">Automobilista (AMS)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">Clase</span>
                {newSimulator === 'rFactor' ? (
                  <select
                    value={newRaceClass === 'Automobilista' ? 'C1' : newRaceClass}
                    onChange={(e) => setNewRaceClass(e.target.value as RaceClass)}
                    className={INPUT_CLASS}
                  >
                    <option value="C1">C1</option>
                    <option value="C2">C2</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value="Automobilista"
                    disabled
                    className={cn(INPUT_CLASS, 'cursor-not-allowed opacity-70')}
                  />
                )}
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">Día y horario</span>
                <input
                  type="text"
                  value={newRaceDay}
                  onChange={(e) => setNewRaceDay(e.target.value)}
                  placeholder="Ej: Lunes 22:00 hs"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">Arancel ARS</span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={newFee}
                  onChange={(e) => setNewFee(e.target.value)}
                  placeholder="15000"
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">
                Descripción breve
              </span>
              <textarea
                rows={2}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Detalle opcional que verá el piloto..."
                className={INPUT_CLASS}
              />
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  resetCreateForm();
                  setCreatingOpen(false);
                }}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleCreate(false)}
                className="rounded-xl border border-slate-300 bg-slate-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-900"
              >
                Crear borrador
              </button>
              <button
                type="button"
                onClick={() => void handleCreate(true)}
                className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
              >
                Crear y publicar
              </button>
            </div>
          </div>
        )}

        {/* Listado editable */}
        <div className="space-y-2">
          {sortedChamps.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
              No hay inscripciones cargadas todavía.
            </p>
          ) : (
            sortedChamps.map((champ) => {
              const isFinished = champ.status === 'finished';
              const isOpen = champ.registrationOpen === true && !isFinished;
              const isEditing = editingId === champ.id;

              return (
                <div
                  key={champ.id}
                  className={cn(
                    'rounded-xl border transition-colors',
                    isEditing
                      ? 'border-[#1d4ed8]/40 bg-sky-50/40'
                      : 'border-slate-200 bg-slate-50/70'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                            isFinished
                              ? 'bg-slate-200 text-slate-600'
                              : isOpen
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                          )}
                        >
                          {isFinished ? 'Finalizado' : isOpen ? 'Publicada' : 'Oculta'}
                        </span>
                        <p className="truncate text-xs font-bold text-slate-900 sm:text-sm">
                          {champ.seasonCode} — {champ.name}
                        </p>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {champ.simulator} · {champ.raceClass} · {champ.raceDay} ·{' '}
                        {formatArs(champ.entryFeeArs)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(champ)}
                        className={cn(
                          'rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors',
                          isEditing
                            ? 'border-[#1d4ed8] bg-[#1d4ed8] text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        )}
                      >
                        {isEditing ? 'Cerrando' : 'Editar'}
                      </button>
                      <button
                        type="button"
                        disabled={isFinished}
                        onClick={() => void handleToggleOpen(champ)}
                        className={cn(
                          'rounded-xl px-3 py-1.5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                          isOpen
                            ? 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        )}
                      >
                        {isOpen ? 'Ocultar' : 'Publicar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteChamp(champ)}
                        aria-label={`Eliminar ${champ.seasonCode} ${champ.name}`}
                        className="rounded-xl border border-red-200 bg-red-50 p-1.5 text-red-600 transition-colors hover:bg-red-600 hover:text-white"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Editor inline */}
                  {isEditing && (
                    <div className="space-y-3 border-t border-slate-200 bg-white p-3.5 rounded-b-xl">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-700">
                            Nombre
                          </span>
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-700">
                            Temporada
                          </span>
                          <input
                            type="text"
                            value={editSeason}
                            onChange={(e) => setEditSeason(e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-700">
                            Plataforma
                          </span>
                          <select
                            value={editSimulator}
                            onChange={(e) => {
                              const sim = e.target.value as Simulator;
                              setEditSimulator(sim);
                              if (sim === 'Automobilista') {
                                setEditRaceClass('Automobilista');
                              } else if (editRaceClass === 'Automobilista') {
                                setEditRaceClass('C1');
                              }
                            }}
                            className={INPUT_CLASS}
                          >
                            <option value="rFactor">rFactor</option>
                            <option value="Automobilista">Automobilista (AMS)</option>
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-700">
                            Clase
                          </span>
                          {editSimulator === 'rFactor' ? (
                            <select
                              value={
                                editRaceClass === 'Automobilista' ? 'C1' : editRaceClass
                              }
                              onChange={(e) =>
                                setEditRaceClass(e.target.value as RaceClass)
                              }
                              className={INPUT_CLASS}
                            >
                              <option value="C1">C1</option>
                              <option value="C2">C2</option>
                            </select>
                          ) : (
                            <input
                              type="text"
                              value="Automobilista"
                              disabled
                              className={cn(INPUT_CLASS, 'cursor-not-allowed opacity-70')}
                            />
                          )}
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-700">
                            Estado
                          </span>
                          <select
                            value={editStatus}
                            onChange={(e) =>
                              setEditStatus(e.target.value as ChampionshipStatus)
                            }
                            className={INPUT_CLASS}
                          >
                            <option value="active">Actual</option>
                            <option value="upcoming">Próximo</option>
                            <option value="finished">Finalizado</option>
                          </select>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-700">
                            Día y horario
                          </span>
                          <input
                            type="text"
                            value={editRaceDay}
                            onChange={(e) => setEditRaceDay(e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </label>
                        <label className="block space-y-1 sm:col-span-2">
                          <span className="text-[11px] font-semibold text-slate-700">
                            Arancel ARS
                          </span>
                          <input
                            type="number"
                            min={0}
                            step={500}
                            value={editFee}
                            onChange={(e) => setEditFee(e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </label>
                      </div>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-700">
                          Descripción
                        </span>
                        <textarea
                          rows={2}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className={INPUT_CLASS}
                        />
                      </label>
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(champ, false)}
                          className="rounded-xl border border-slate-300 bg-slate-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-900"
                        >
                          Guardar cambios
                        </button>
                        {!isOpen && (
                          <button
                            type="button"
                            onClick={() => void handleSaveEdit(champ, true)}
                            className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
                          >
                            Guardar y publicar
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bloque 2: Datos de transferencia y templates de pintura (colapsable) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Datos de transferencia y templates
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Alias, CBU, banco, titular y enlaces de templates enviados para skin personalizado.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPaymentOpen((prev) => !prev)}
            className="shrink-0 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            {paymentOpen ? 'Minimizar' : 'Editar datos'}
          </button>
        </div>

        {paymentOpen && (
          <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">Alias</span>
                <input
                  type="text"
                  value={bankAlias}
                  onChange={(e) => setBankAlias(e.target.value)}
                  placeholder="laps.liga.sim"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">CBU / CVU</span>
                <input
                  type="text"
                  value={bankCbu}
                  onChange={(e) => setBankCbu(e.target.value)}
                  placeholder="0000003100000000000000"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">
                  Banco / Billetera
                </span>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Ej: Mercado Pago / Banco Galicia"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">Titular</span>
                <input
                  type="text"
                  value={bankHolder}
                  onChange={(e) => setBankHolder(e.target.value)}
                  placeholder="Nombre del titular"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">
                  Link templates rFactor (C1 / C2)
                </span>
                <input
                  type="text"
                  value={tplRfactor}
                  onChange={(e) => setTplRfactor(e.target.value)}
                  placeholder="https://..."
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">
                  Link templates Automobilista (AMS)
                </span>
                <input
                  type="text"
                  value={tplAms}
                  onChange={(e) => setTplAms(e.target.value)}
                  placeholder="https://..."
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleSavePaymentAndTemplates()}
                className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
              >
                Guardar datos de pago y templates
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bloque 3: Comprobantes y transferencias recibidas */}
      <div className="space-y-3">
        <AnimatedTabs<'all' | RegistrationStatus>
          layoutId="admin-reg-filter"
          size="sm"
          value={regFilter}
          onChange={setRegFilter}
          options={[
            { value: 'all', label: 'Todas' },
            { value: 'pending_review', label: 'Pendientes', count: pendingCount },
            { value: 'approved', label: 'Aprobadas' },
            { value: 'rejected', label: 'Rechazadas' },
          ]}
        />

        {filteredRegs.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            No hay inscripciones en este estado.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredRegs.map((reg) => {
              const vehicleLabel = [
                reg.carModel || null,
                reg.carNumber > 0 ? `#${reg.carNumber}` : null,
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <article
                  key={reg.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold tabular-nums text-[#1d4ed8]">
                          {reg.receiptCode}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            STATUS_STYLE[reg.status]
                          )}
                        >
                          {REGISTRATION_STATUS_LABELS[reg.status]}
                        </span>
                        {reg.skinChoice && (
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                              reg.skinChoice === 'custom_skin'
                                ? 'bg-sky-100 text-[#0c2348]'
                                : 'bg-slate-100 text-slate-700'
                            )}
                          >
                            {reg.skinChoice === 'custom_skin'
                              ? `Skin personalizado${reg.templatesEmailSent ? ' (mail enviado)' : ''}`
                              : 'Skin extra de la liga'}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-slate-900">
                        {reg.pilotName}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {reg.championshipName} · {reg.simulator} · {reg.raceClass}
                        {vehicleLabel ? ` · ${vehicleLabel}` : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {reg.email} · {reg.whatsapp} · {formatDateAr(reg.createdAt, true)} hs
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <span className="block text-lg font-bold tabular-nums text-[#0c2348]">
                        {formatArs(reg.amountArs)}
                      </span>
                      {reg.transferReference && (
                        <span className="block text-xs tabular-nums text-slate-600">
                          Ref: {reg.transferReference}
                        </span>
                      )}
                      {reg.receiptUrl && (
                        <a
                          href={reg.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-block text-xs font-semibold text-[#1d4ed8] underline hover:text-[#0c2348]"
                        >
                          Ver comprobante
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                    <input
                      type="text"
                      value={noteByRegId[reg.id] ?? reg.adminNotes}
                      onChange={(e) =>
                        setNoteByRegId((prev) => ({ ...prev, [reg.id]: e.target.value }))
                      }
                      placeholder="Nota interna..."
                      className="min-w-0 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 sm:min-w-[200px] sm:flex-1 sm:text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleReviewRegistration(reg.id, 'approved')}
                      className="flex-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 sm:flex-none"
                    >
                      Aprobar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleReviewRegistration(reg.id, 'rejected')}
                      className="flex-1 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-600 hover:text-white sm:flex-none"
                    >
                      Rechazar
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
