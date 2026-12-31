'use client';

import { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { AnimatedTabs } from '@/components/motion/AnimatedTabs';
import { LEAGUE_CONFIG, REGISTRATION_STATUS_LABELS } from '@/config/league';
import {
  deleteChampionship,
  deleteRegistration,
  saveSiteContent,
  setChampionshipRegistrationOpen,
  updateRegistrationStatus,
  upsertChampionship,
  waitForServerSync,
} from '@/lib/repository';
import { cn, formatArs, formatDateAr, formatDateNumericAr, slugify } from '@/lib/utils';
import type {
  Championship,
  ChampionshipStatus,
  RaceClass,
  Registration,
  RegistrationStatus,
  Simulator,
} from '@/types/laps';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-500/60 bg-[#0d1422] px-3 py-2 text-base text-slate-100 placeholder:text-slate-400 focus:border-[#38bdf8] focus:bg-[#10192b] focus:outline-none focus:ring-2 focus:ring-[#38bdf8]/30 sm:text-sm';

const STATUS_STYLE: Record<RegistrationStatus, string> = {
  pending_review: 'border border-amber-400/35 bg-amber-500/15 text-amber-200',
  approved: 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  rejected: 'border border-red-400/35 bg-red-500/15 text-red-200',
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
  const [newSimulator, setNewSimulator] = useState<Simulator>('rFactor');
  const [newRaceClass, setNewRaceClass] = useState<RaceClass>('C1');
  const [newRaceDay, setNewRaceDay] = useState('Lunes 22:00 hs');
  const [newStartDate, setNewStartDate] = useState('');
  const [newFee, setNewFee] = useState('8500');
  const [newDescription, setNewDescription] = useState('');

  // Bloque 1: Editar inscripción existente inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editSimulator, setEditSimulator] = useState<Simulator>('rFactor');
  const [editRaceClass, setEditRaceClass] = useState<RaceClass>('C1');
  const [editStatus, setEditStatus] = useState<ChampionshipStatus>('active');
  const [editRaceDay, setEditRaceDay] = useState('');
  const [editStartDate, setEditStartDate] = useState('');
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
  const [whatsappNum, setWhatsappNum] = useState(
    data.siteContent.whatsappNumber || LEAGUE_CONFIG.whatsappNumber
  );

  // Bloque 3: Comprobantes y transferencias
  const [regFilter, setRegFilter] = useState<'all' | RegistrationStatus>('all');
  const [noteByRegId, setNoteByRegId] = useState<Record<string, string>>({});

  useEffect(() => {
    setBankAlias(data.siteContent.bankAlias || '');
    setBankCbu(data.siteContent.bankCbu || '');
    setBankName(data.siteContent.bankName || '');
    setBankHolder(data.siteContent.bankHolder || '');
    setTplRfactor(data.siteContent.skinTemplatesRfactorUrl || '');
    setTplAms(data.siteContent.skinTemplatesAmsUrl || '');
    setWhatsappNum(data.siteContent.whatsappNumber || LEAGUE_CONFIG.whatsappNumber);
  }, [data.siteContent]);

  const sortedChamps = useMemo(
    () =>
      [...data.championships].sort((a, b) => {
        const aOpen = Number(a.registrationOpen === true && a.status !== 'finished');
        const bOpen = Number(b.registrationOpen === true && b.status !== 'finished');
        if (bOpen !== aOpen) return bOpen - aOpen;
        const dateCmp = b.startDate.localeCompare(a.startDate);
        if (dateCmp !== 0) return dateCmp;
        return b.id.localeCompare(a.id);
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
    setNewSimulator('rFactor');
    setNewRaceClass('C1');
    setNewRaceDay('Lunes 22:00 hs');
    setNewStartDate('');
    setNewFee('8500');
    setNewDescription('');
  };

  const handleCreate = async (publishNow: boolean) => {
    const cleanName = newName.trim();
    if (!cleanName) {
      onFlash('Completá el nombre de la inscripción.');
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const effectiveClass: RaceClass =
      newSimulator === 'Automobilista' ? 'Automobilista' : newRaceClass === 'Automobilista' ? 'C1' : newRaceClass;
    const fee = Math.max(0, Math.round(Number(newFee) || 0));

    const effectiveStartDate = newStartDate.trim() || today;
    const newChamp: Championship = {
      id: `champ-reg-${Date.now()}`,
      slug: `${slugify(cleanName) || 'inscripcion'}-${Date.now().toString(36)}`,
      name: cleanName,
      seasonCode: '',
      simulator: newSimulator,
      raceClass: effectiveClass,
      status: 'active',
      raceDay: newRaceDay.trim() || 'A confirmar',
      startDate: effectiveStartDate,
      endDate: effectiveStartDate,
      totalRounds: 4,
      entryFeeArs: fee,
      maxDrivers: 28,
      description: newDescription.trim(),
      rulesSummary: [],
      isPublished: false,
      registrationOpen: publishNow,
      roundTables: {},
    };

    try {
      await upsertChampionship(newChamp);
      await refresh();
    } catch (err) {
      onFlash(
        err instanceof Error ? err.message : 'No se pudo guardar la inscripción.'
      );
      return;
    }
    resetCreateForm();
    setCreatingOpen(false);
    onFlash(
      publishNow
        ? `"${cleanName}" creada y publicada en /inscripcion.`
        : `"${cleanName}" guardada como borrador (oculta).`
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
    setEditSimulator(champ.simulator);
    setEditRaceClass(champ.raceClass);
    setEditStatus(champ.status);
    setEditRaceDay(champ.raceDay);
    setEditStartDate(champ.startDate || '');
    setEditFee(String(champ.entryFeeArs));
    setEditDescription(champ.description || '');
  };

  const handleSaveEdit = async (champ: Championship, publishNow: boolean) => {
    const cleanName = editName.trim();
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
    const preservedSeason = champ.seasonCode || '';

    try {
      await upsertChampionship({
        ...champ,
        name: cleanName,
        seasonCode: preservedSeason,
        slug:
          champ.slug ||
          slugify(preservedSeason ? `${cleanName}-${preservedSeason}` : cleanName) ||
          `champ-${Date.now().toString(36)}`,
        simulator: editSimulator,
        raceClass: effectiveClass,
        status: nextStatus,
        raceDay: editRaceDay.trim() || 'A confirmar',
        startDate: editStartDate.trim() || champ.startDate,
        entryFeeArs: Math.max(0, Math.round(Number(editFee) || 0)),
        description: editDescription.trim(),
        registrationOpen: nextOpen,
      });
      await refresh();
    } catch (err) {
      onFlash(
        err instanceof Error ? err.message : 'No se pudo actualizar la inscripción.'
      );
      return;
    }
    setEditingId(null);
    onFlash(
      publishNow
        ? `"${cleanName}" actualizada y publicada en /inscripcion.`
        : `"${cleanName}" actualizada.`
    );
  };

  const handleToggleOpen = async (champ: Championship) => {
    const nextOpen = !(champ.registrationOpen === true && champ.status !== 'finished');
    setChampionshipRegistrationOpen(champ.id, nextOpen);
    const sync = await waitForServerSync();
    await refresh();
    if (!sync.ok) {
      onFlash(sync.error || 'No se pudo actualizar el estado en el servidor.');
      return;
    }
    onFlash(
      nextOpen
        ? `"${champ.name}" publicada en /inscripcion.`
        : `"${champ.name}" ocultada de /inscripcion.`
    );
  };

  const handleDeleteChamp = async (champ: Championship) => {
    const ok = window.confirm(
      `¿Eliminar "${champ.name}"? Esta acción no se puede deshacer.`
    );
    if (!ok) return;
    try {
      await deleteChampionship(champ.id);
      if (editingId === champ.id) setEditingId(null);
      await refresh();
      onFlash(`"${champ.name}" eliminada.`);
    } catch (err) {
      await refresh();
      onFlash(
        err instanceof Error ? err.message : 'No se pudo eliminar la inscripción.'
      );
    }
  };

  const handleSavePaymentAndTemplates = async () => {
    const cleanWa = whatsappNum.replace(/\D/g, '') || LEAGUE_CONFIG.whatsappNumber;
    const { saved } = saveSiteContent({
      ...data.siteContent,
      bankAlias: bankAlias.trim(),
      bankCbu: bankCbu.trim(),
      bankName: bankName.trim(),
      bankHolder: bankHolder.trim(),
      skinTemplatesRfactorUrl: tplRfactor.trim(),
      skinTemplatesAmsUrl: tplAms.trim(),
      whatsappNumber: cleanWa,
    });
    const sync = await waitForServerSync();
    await refresh();
    if (!sync.ok) {
      onFlash(sync.error || 'No se pudieron guardar los datos en el servidor.');
      return;
    }
    onFlash(
      saved
        ? 'Datos de transferencia, WhatsApp y templates guardados.'
        : 'No se pudieron guardar los datos.'
    );
  };

  const handleDeleteRegistration = async (reg: Registration) => {
    const ok = window.confirm(
      `¿Eliminar la inscripción de "${reg.pilotName}" (${reg.receiptCode})? Esta acción no se puede deshacer.`
    );
    if (!ok) return;
    try {
      await deleteRegistration(reg.id);
      await refresh();
      onFlash(`Inscripción de "${reg.pilotName}" eliminada.`);
    } catch (err) {
      await refresh();
      onFlash(
        err instanceof Error ? err.message : 'No se pudo eliminar la inscripción.'
      );
    }
  };

  const handleReviewRegistration = async (id: string, status: RegistrationStatus) => {
    const note =
      noteByRegId[id] ??
      (status === 'approved' ? 'Transferencia verificada.' : 'Revisar comprobante.');
    await updateRegistrationStatus(id, status, note);
    const sync = await waitForServerSync();
    await refresh();
    if (!sync.ok) {
      onFlash(sync.error || 'No se pudo guardar la revisión en el servidor.');
      return;
    }
    onFlash(
      status === 'approved'
        ? 'Transferencia aprobada correctamente.'
        : 'Inscripción marcada como rechazada.'
    );
  };

  return (
    <div className="space-y-5">
      {/* Bloque 1: Inscripciones para pilotos */}
      <div className="space-y-3 rounded-2xl border border-slate-600/50 bg-[#1a253a] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-50">
              Inscripciones para pilotos
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Solo las inscripciones marcadas como <strong>Publicada</strong> aparecen en{' '}
              <code className="font-semibold text-sky-200">/inscripcion</code>.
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
                ? 'border border-slate-500/50 bg-[#1f2d45] text-slate-100 hover:border-slate-400/60 hover:bg-[#283a58]'
                : 'bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white hover:opacity-95'
            )}
          >
            {creatingOpen ? 'Cerrar formulario' : '+ Nueva inscripción'}
          </button>
        </div>

        {/* Formulario colapsable de creación */}
        {creatingOpen && (
          <div className="space-y-3 rounded-2xl border border-[#38bdf8]/40 bg-[#121b2c] p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
              Nueva inscripción
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-[11px] font-semibold text-slate-200">Nombre</span>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej: Clase 1 — Apertura"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-200">Plataforma</span>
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
                <span className="text-[11px] font-semibold text-slate-200">Clase</span>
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
                <span className="text-[11px] font-semibold text-slate-200">Día y horario</span>
                <input
                  type="text"
                  value={newRaceDay}
                  onChange={(e) => setNewRaceDay(e.target.value)}
                  placeholder="Ej: Lunes 22:00 hs"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-200">
                  Fecha de inicio
                </span>
                <input
                  type="date"
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                  className={INPUT_CLASS}
                />
                <span className="block text-[10px] text-slate-400">
                  Alimenta el contador de próxima fecha del Inicio.
                </span>
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-[11px] font-semibold text-slate-200">Arancel ARS</span>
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
              <span className="text-[11px] font-semibold text-slate-200">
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
                className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleCreate(false)}
                className="rounded-xl border border-[#38bdf8]/35 bg-[#1e3a5f] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#254975]"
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
            <p className="rounded-xl border border-slate-600/50 bg-[#121b2c] p-4 text-center text-xs text-slate-400">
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
                      ? 'border-[#38bdf8]/50 bg-[#14223a]'
                      : 'border-slate-600/50 bg-[#121b2c]'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                            isFinished
                              ? 'border border-slate-500/40 bg-slate-700/60 text-slate-300'
                              : isOpen
                                ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                                : 'border border-slate-500/40 bg-slate-700/60 text-slate-200'
                          )}
                        >
                          {isFinished ? 'Finalizado' : isOpen ? 'Publicada' : 'Oculta'}
                        </span>
                        <p className="truncate text-xs font-bold text-slate-50 sm:text-sm">
                          {champ.name}
                        </p>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {champ.simulator} · {champ.raceClass} · {champ.raceDay} · Inicio{' '}
                        {formatDateNumericAr(champ.startDate)} · {formatArs(champ.entryFeeArs)}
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
                            : 'border-slate-500/50 bg-[#1f2d45] text-slate-100 hover:border-slate-400/60 hover:bg-[#283a58]'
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
                            ? 'border border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        )}
                      >
                        {isOpen ? 'Ocultar' : 'Publicar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteChamp(champ)}
                        aria-label={`Eliminar ${champ.name}`}
                        className="rounded-xl border border-red-400/40 bg-red-500/15 p-1.5 text-red-200 transition-colors hover:bg-red-600 hover:text-white"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Editor inline */}
                  {isEditing && (
                    <div className="space-y-3 border-t border-slate-600/50 bg-[#1a253a] p-3.5 rounded-b-xl">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block space-y-1 sm:col-span-2">
                          <span className="text-[11px] font-semibold text-slate-200">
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
                          <span className="text-[11px] font-semibold text-slate-200">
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
                          <span className="text-[11px] font-semibold text-slate-200">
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
                          <span className="text-[11px] font-semibold text-slate-200">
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
                          <span className="text-[11px] font-semibold text-slate-200">
                            Día y horario
                          </span>
                          <input
                            type="text"
                            value={editRaceDay}
                            onChange={(e) => setEditRaceDay(e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-200">
                            Fecha de inicio
                          </span>
                          <input
                            type="date"
                            value={editStartDate}
                            onChange={(e) => setEditStartDate(e.target.value)}
                            className={INPUT_CLASS}
                          />
                          <span className="block text-[10px] text-slate-400">
                            Alimenta el contador de próxima fecha del Inicio.
                          </span>
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-200">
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
                        <span className="text-[11px] font-semibold text-slate-200">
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
                          className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(champ, false)}
                          className="rounded-xl border border-[#38bdf8]/35 bg-[#1e3a5f] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#254975]"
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
      <div className="rounded-2xl border border-slate-600/50 bg-[#1a253a] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-50">
              Datos de transferencia, WhatsApp y templates
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Alias, CBU, banco, titular, número de WhatsApp (comprobantes y ayuda) y enlaces de templates.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPaymentOpen((prev) => !prev)}
            className="shrink-0 rounded-xl border border-slate-500/50 bg-[#1f2d45] px-3.5 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
          >
            {paymentOpen ? 'Minimizar' : 'Editar datos'}
          </button>
        </div>

        {paymentOpen && (
          <div className="mt-4 space-y-3 border-t border-slate-600/50 pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-200">Alias</span>
                <input
                  type="text"
                  value={bankAlias}
                  onChange={(e) => setBankAlias(e.target.value)}
                  placeholder="laps.liga.sim"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-200">CBU / CVU</span>
                <input
                  type="text"
                  value={bankCbu}
                  onChange={(e) => setBankCbu(e.target.value)}
                  placeholder="0000003100000000000000"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-200">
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
                <span className="text-[11px] font-semibold text-slate-200">Titular</span>
                <input
                  type="text"
                  value={bankHolder}
                  onChange={(e) => setBankHolder(e.target.value)}
                  placeholder="Nombre del titular"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-[11px] font-semibold text-slate-200">
                  Número de WhatsApp de la liga (comprobantes y ayuda)
                </span>
                <input
                  type="text"
                  value={whatsappNum}
                  onChange={(e) => setWhatsappNum(e.target.value)}
                  placeholder="Ej: 5491138452090"
                  className={cn(INPUT_CLASS, 'tabular-nums')}
                />
                <span className="block text-[11px] text-slate-400">
                  Formato internacional sin + ni espacios (código de país + área + número). Se usa en el botón de comprobante y en todos los botones de WhatsApp.
                </span>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-200">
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
                <span className="text-[11px] font-semibold text-slate-200">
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
                Guardar datos de pago, WhatsApp y templates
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
          <p className="rounded-2xl border border-slate-600/50 bg-[#1a253a] p-6 text-center text-sm text-slate-400">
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
                  className="rounded-2xl border border-slate-600/50 bg-[#1a253a] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold tabular-nums text-[#38bdf8]">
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
                                ? 'border border-[#38bdf8]/35 bg-[#38bdf8]/15 text-sky-200'
                                : 'border border-slate-500/40 bg-slate-700/60 text-slate-200'
                            )}
                          >
                            {reg.skinChoice === 'custom_skin'
                              ? `Skin personalizado${reg.templatesEmailSent ? ' (mail enviado)' : ''}`
                              : 'Skin extra de la liga'}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-slate-50">
                        {reg.pilotName}
                      </h3>
                      <p className="text-xs text-slate-300">
                        {reg.championshipName} · {reg.simulator} ·{' '}
                        {reg.raceClass === 'C1+C2'
                          ? 'C1 + C2 (Ambas clases)'
                          : reg.raceClass}
                        {vehicleLabel ? ` · ${vehicleLabel}` : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {reg.email} · {reg.whatsapp} · {formatDateAr(reg.createdAt, true)} hs
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <span className="block text-lg font-bold tabular-nums text-[#38bdf8]">
                        {formatArs(reg.amountArs)}
                      </span>
                      {reg.transferReference && (
                        <span className="block text-xs tabular-nums text-slate-300">
                          Ref: {reg.transferReference}
                        </span>
                      )}
                      {reg.receiptUrl && (
                        <a
                          href={reg.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-block text-xs font-semibold text-[#38bdf8] underline hover:text-white"
                        >
                          Ver comprobante
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-600/50 bg-[#121b2c] p-2.5">
                    <input
                      type="text"
                      value={noteByRegId[reg.id] ?? reg.adminNotes}
                      onChange={(e) =>
                        setNoteByRegId((prev) => ({ ...prev, [reg.id]: e.target.value }))
                      }
                      placeholder="Nota interna..."
                      className="min-w-0 w-full rounded-xl border border-slate-500/60 bg-[#0d1422] px-3 py-2 text-base text-slate-100 placeholder:text-slate-400 focus:border-[#38bdf8] focus:outline-none focus:ring-2 focus:ring-[#38bdf8]/30 sm:min-w-[200px] sm:flex-1 sm:text-xs"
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
                      className="flex-1 rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-200 transition-colors hover:bg-red-600 hover:text-white sm:flex-none"
                    >
                      Rechazar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteRegistration(reg)}
                      aria-label={`Eliminar inscripción de ${reg.pilotName}`}
                      title="Eliminar inscripción"
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-red-400/40 bg-red-500/15 px-3 py-2 text-xs font-semibold text-red-200 transition-colors hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Eliminar</span>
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
