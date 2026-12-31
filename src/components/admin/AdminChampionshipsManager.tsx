'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { CARS_BY_CLASS, RACE_CLASS_LABELS } from '@/config/league';
import {
  clearChampionshipRoundTable,
  deleteChampionship,
  saveChampionshipRoundTable,
  setChampionshipPublished,
  upsertChampionship,
} from '@/lib/repository';
import { cn, compressImageToDataUrl, formatArs, slugify } from '@/lib/utils';
import type {
  Championship,
  ChampionshipDisplayMode,
  ChampionshipRoundTable,
  ChampionshipStatus,
  DriverStanding,
  RaceClass,
  Simulator,
  SubLeague,
} from '@/types/laps';

const INPUT_CLASS =
  'w-full rounded-2xl border border-slate-500/60 bg-[#0d1422] px-3.5 py-2.5 text-base text-slate-100 placeholder:text-slate-400 focus:border-[#38bdf8] focus:bg-[#10192b] focus:outline-none focus:ring-2 focus:ring-[#38bdf8]/30 sm:text-sm';

const STATUS_LABELS: Record<ChampionshipStatus, string> = {
  active: 'Actual',
  upcoming: 'Próximo',
  finished: 'Finalizado',
};

const DISPLAY_MODE_LABELS: Record<ChampionshipDisplayMode, string> = {
  image: 'Imagen',
  manual: 'Tabla a mano',
  both: 'Ambas',
};

const ROUNDS: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];

function hasTableContent(table?: ChampionshipRoundTable): boolean {
  if (!table) return false;
  return Boolean(table.imageUrl?.trim()) || table.manualStandings.length > 0;
}

function createEmptyRound(roundNumber: 1 | 2 | 3 | 4): ChampionshipRoundTable {
  return {
    roundNumber,
    imageUrl: '',
    displayMode: 'image',
    manualStandings: [],
    isPublished: false,
  };
}

interface AdminChampionshipsManagerProps {
  onFlash: (message: string) => void;
}

function ChampionshipEditorPanel({
  champ,
  onClose,
  onFlash,
}: {
  champ: Championship;
  onClose: () => void;
  onFlash: (message: string) => void;
}) {
  const { refresh } = useLapsStore();
  const [innerTab, setInnerTab] = useState<'rounds' | 'details'>('rounds');
  const [selectedRound, setSelectedRound] = useState<1 | 2 | 3 | 4>(1);
  const [contentModeTab, setContentModeTab] = useState<'image' | 'manual'>('image');

  // Detalles editables del campeonato
  const [name, setName] = useState(champ.name);
  const [seasonCode, setSeasonCode] = useState(champ.seasonCode);
  const [status, setStatus] = useState<ChampionshipStatus>(champ.status);
  const [simulator, setSimulator] = useState<Simulator>(champ.simulator);
  const [raceClass, setRaceClass] = useState<RaceClass>(champ.raceClass);
  const [raceDay, setRaceDay] = useState(champ.raceDay);
  const [entryFeeArs, setEntryFeeArs] = useState(String(champ.entryFeeArs));
  const [totalRounds, setTotalRounds] = useState(String(champ.totalRounds));
  const [description, setDescription] = useState(champ.description);

  // Estado editable de la Fecha seleccionada (F1..F4)
  const storedRound = champ.roundTables?.[selectedRound];
  const [roundDraft, setRoundDraft] = useState<ChampionshipRoundTable>(
    () => (storedRound ? structuredClone(storedRound) : createEmptyRound(selectedRound))
  );
  const [imageUrlInput, setImageUrlInput] = useState<string>(() =>
    storedRound?.imageUrl && !storedRound.imageUrl.startsWith('data:image/')
      ? storedRound.imageUrl
      : ''
  );
  const [uploadingImage, setUploadingImage] = useState(false);

  // Form piloto manual para la fecha seleccionada
  const [editingStandingId, setEditingStandingId] = useState<string | null>(null);
  const [sPilot, setSPilot] = useState('');
  const [sCar, setSCar] = useState('');
  const [sNum, setSNum] = useState('');
  const [sPts, setSPts] = useState('');
  const [sWins, setSWins] = useState('0');
  const [sPodiums, setSPodiums] = useState('0');
  const [sFastest, setSFastest] = useState('0');
  const [sStarted, setSStarted] = useState('1');
  const [sSubLeague, setSSubLeague] = useState<'' | SubLeague>('');

  const resetStandingForm = () => {
    setEditingStandingId(null);
    setSPilot('');
    setSCar('');
    setSNum('');
    setSPts('');
    setSWins('0');
    setSPodiums('0');
    setSFastest('0');
    setSStarted('1');
    setSSubLeague('');
  };

  // Cargar el estado guardado al cambiar de fecha (F1..F4)
  useEffect(() => {
    const existing = champ.roundTables?.[selectedRound];
    const next = existing ? structuredClone(existing) : createEmptyRound(selectedRound);
    setRoundDraft(next);
    setImageUrlInput(
      next.imageUrl && !next.imageUrl.startsWith('data:image/') ? next.imageUrl : ''
    );
    resetStandingForm();
  }, [selectedRound, champ.id, champ.roundTables]);

  const handleUploadImage = async (file: File) => {
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      if (!dataUrl) {
        onFlash('No se pudo leer la imagen.');
        return;
      }
      const nextMode: ChampionshipDisplayMode =
        roundDraft.displayMode === 'manual' && roundDraft.manualStandings.length > 0
          ? 'both'
          : roundDraft.displayMode === 'manual'
            ? 'image'
            : roundDraft.displayMode;
      const nextTable: ChampionshipRoundTable = {
        ...roundDraft,
        imageUrl: dataUrl,
        displayMode: nextMode,
      };
      setRoundDraft(nextTable);
      setImageUrlInput('');
      const { saved } = saveChampionshipRoundTable(champ.id, selectedRound, nextTable);
      await refresh();
      onFlash(
        saved
          ? `Imagen cargada en Fecha ${selectedRound}. Tocá "Publicar Fecha ${selectedRound}" cuando esté lista.`
          : 'Almacenamiento local lleno. Probá una imagen más liviana o usar una URL.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleApplyImageUrl = async () => {
    const clean = imageUrlInput.trim();
    if (!clean) return;
    const nextTable: ChampionshipRoundTable = {
      ...roundDraft,
      imageUrl: clean,
      displayMode: roundDraft.displayMode === 'manual' ? 'both' : roundDraft.displayMode,
    };
    setRoundDraft(nextTable);
    const { saved } = saveChampionshipRoundTable(champ.id, selectedRound, nextTable);
    await refresh();
    onFlash(saved ? `URL guardada en Fecha ${selectedRound}.` : 'No se pudo guardar.');
  };

  const handleRemoveImage = async () => {
    const nextTable: ChampionshipRoundTable = {
      ...roundDraft,
      imageUrl: '',
    };
    setRoundDraft(nextTable);
    setImageUrlInput('');
    saveChampionshipRoundTable(champ.id, selectedRound, nextTable);
    await refresh();
    onFlash(`Imagen quitada de Fecha ${selectedRound}.`);
  };

  const handleAddOrUpdateStanding = async (e: FormEvent) => {
    e.preventDefault();
    if (!sPilot.trim()) return;
    const row: DriverStanding = {
      id: editingStandingId ?? `st-${champ.id}-f${selectedRound}-${Date.now()}`,
      championshipId: champ.id,
      raceClass,
      subLeague: raceClass === 'C2' && sSubLeague ? sSubLeague : undefined,
      pilotName: sPilot.trim(),
      carModel: sCar.trim() || CARS_BY_CLASS[raceClass][0] || 'Auto',
      carNumber: Number(sNum) || 0,
      points: Number(sPts) || 0,
      wins: Number(sWins) || 0,
      podiums: Number(sPodiums) || 0,
      fastestLaps: Number(sFastest) || 0,
      racesStarted: Number(sStarted) || 0,
    };
    const exists = roundDraft.manualStandings.some((r) => r.id === row.id);
    const nextRows = (
      exists
        ? roundDraft.manualStandings.map((r) => (r.id === row.id ? row : r))
        : [...roundDraft.manualStandings, row]
    ).sort((a, b) => b.points - a.points || b.wins - a.wins || b.podiums - a.podiums);

    const nextMode: ChampionshipDisplayMode =
      roundDraft.displayMode === 'image' && !roundDraft.imageUrl
        ? 'manual'
        : roundDraft.displayMode;

    const nextTable: ChampionshipRoundTable = {
      ...roundDraft,
      displayMode: nextMode,
      manualStandings: nextRows,
    };
    setRoundDraft(nextTable);
    const { saved } = saveChampionshipRoundTable(champ.id, selectedRound, nextTable);
    await refresh();
    resetStandingForm();
    onFlash(
      saved
        ? `Piloto guardado en Fecha ${selectedRound}.`
        : 'Almacenamiento local lleno.'
    );
  };

  const handleDeleteStanding = async (rowId: string) => {
    const nextTable: ChampionshipRoundTable = {
      ...roundDraft,
      manualStandings: roundDraft.manualStandings.filter((r) => r.id !== rowId),
    };
    setRoundDraft(nextTable);
    saveChampionshipRoundTable(champ.id, selectedRound, nextTable);
    await refresh();
    onFlash(`Piloto eliminado de Fecha ${selectedRound}.`);
  };

  const handleSaveRoundDraft = async () => {
    const { saved } = saveChampionshipRoundTable(champ.id, selectedRound, roundDraft);
    await refresh();
    onFlash(
      saved
        ? `Fecha ${selectedRound} guardada correctamente.`
        : 'Almacenamiento local lleno.'
    );
  };

  const handleToggleRoundPublish = async () => {
    const nextPublished = !roundDraft.isPublished;
    if (nextPublished && !hasTableContent(roundDraft)) {
      onFlash(`Cargá una imagen o al menos un piloto antes de publicar Fecha ${selectedRound}.`);
      return;
    }
    const nextTable: ChampionshipRoundTable = {
      ...roundDraft,
      isPublished: nextPublished,
    };
    setRoundDraft(nextTable);
    saveChampionshipRoundTable(champ.id, selectedRound, nextTable);
    await refresh();
    onFlash(
      nextPublished
        ? `Fecha ${selectedRound} publicada.`
        : `Fecha ${selectedRound} pasada a borrador.`
    );
  };

  const handleDeleteRound = async () => {
    clearChampionshipRoundTable(champ.id, selectedRound);
    setRoundDraft(createEmptyRound(selectedRound));
    setImageUrlInput('');
    await refresh();
    onFlash(`Publicación de Fecha ${selectedRound} borrada.`);
  };

  const saveDetailsOnly = async () => {
    const updated: Championship = {
      ...champ,
      slug: champ.slug || slugify(`${name}-${seasonCode}`),
      name: name.trim() || champ.name,
      seasonCode: seasonCode.trim().toUpperCase() || champ.seasonCode,
      simulator,
      raceClass,
      status,
      raceDay: raceDay.trim(),
      totalRounds: Number(totalRounds) || 4,
      entryFeeArs: Number(entryFeeArs) || 15000,
      description: description.trim() || 'Competencia 100% individual por piloto.',
    };
    await upsertChampionship(updated);
  };

  const handlePublishChampionship = async () => {
    await saveDetailsOnly();
    if (hasTableContent(roundDraft)) {
      saveChampionshipRoundTable(champ.id, selectedRound, roundDraft);
    }
    setChampionshipPublished(champ.id, true);
    await refresh();
    onFlash(`"${name.trim()}" publicado en /campeonatos.`);
    onClose();
  };

  const handleUnpublishChampionship = async () => {
    setChampionshipPublished(champ.id, false);
    await refresh();
    onFlash(`"${champ.name}" despublicado (ahora es borrador, no visible para pilotos).`);
  };

  const handleSaveChampDraft = async () => {
    await saveDetailsOnly();
    if (hasTableContent(roundDraft)) {
      saveChampionshipRoundTable(champ.id, selectedRound, roundDraft);
    }
    await refresh();
    onFlash(`Cambios de "${name.trim()}" guardados.`);
  };

  const isPublished = champ.isPublished === true;
  const roundHasData =
    hasTableContent(champ.roundTables?.[selectedRound]) || hasTableContent(roundDraft);

  return (
    <div className="border-t border-slate-600/50 bg-[#111928] p-4 sm:p-6">
      {/* Sub-tabs: Tablas por Fecha vs Detalles */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-600/50 bg-[#121b2c] p-1.5 sm:inline-flex">
        <button
          type="button"
          onClick={() => setInnerTab('rounds')}
          className={cn(
            'rounded-xl px-4 py-2 text-xs font-bold transition-colors',
            innerTab === 'rounds'
              ? 'bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white'
              : 'text-slate-300 hover:text-white'
          )}
        >
          Tablas por Fecha (F1–F4)
        </button>
        <button
          type="button"
          onClick={() => setInnerTab('details')}
          className={cn(
            'rounded-xl px-4 py-2 text-xs font-bold transition-colors',
            innerTab === 'details'
              ? 'bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white'
              : 'text-slate-300 hover:text-white'
          )}
        >
          Detalles del campeonato
        </button>
      </div>

      {innerTab === 'rounds' ? (
        <div className="mt-5 space-y-4">
          {/* Selector de Fecha 1 a 4 con estado visible */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ROUNDS.map((num) => {
              const tbl = champ.roundTables?.[num];
              const active = selectedRound === num;
              const statusText = tbl?.isPublished
                ? 'Publicada'
                : hasTableContent(tbl)
                  ? 'Guardada'
                  : 'Vacía';
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => setSelectedRound(num)}
                  className={cn(
                    'flex flex-col items-start rounded-2xl border px-3.5 py-2.5 text-left transition-colors',
                    active
                      ? 'border-[#38bdf8]/60 bg-[#1d4ed8] text-white'
                      : 'border-slate-600/50 bg-[#1a253a] text-slate-100 hover:border-slate-400/60 hover:bg-[#1f2d45]'
                  )}
                >
                  <span className="text-xs font-extrabold">Fecha {num}</span>
                  <span
                    className={cn(
                      'mt-0.5 text-[10px] font-bold uppercase tracking-wider',
                      active
                        ? tbl?.isPublished
                          ? 'text-emerald-200'
                          : 'text-sky-100'
                        : tbl?.isPublished
                          ? 'text-emerald-300'
                          : hasTableContent(tbl)
                            ? 'text-amber-300'
                            : 'text-slate-400'
                    )}
                  >
                    {statusText}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Editor de la fecha seleccionada */}
          <div className="space-y-4 rounded-2xl border border-slate-600/50 bg-[#1a253a] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-50">
                  {[champ.seasonCode, RACE_CLASS_LABELS[raceClass]].filter(Boolean).join(' · ')} — Fecha {selectedRound}
                </h4>
                <p className="text-xs text-slate-400">
                  {roundDraft.isPublished
                    ? 'Estado: Publicada (visible para pilotos)'
                    : 'Estado: Borrador / Guardada'}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-600/50 bg-[#121b2c] p-1">
                {(['image', 'manual', 'both'] as ChampionshipDisplayMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() =>
                      setRoundDraft((prev) => ({ ...prev, displayMode: mode }))
                    }
                    className={cn(
                      'rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors',
                      roundDraft.displayMode === mode
                        ? 'bg-[#1d4ed8] text-white shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    )}
                  >
                    {DISPLAY_MODE_LABELS[mode]}
                  </button>
                ))}
              </div>
            </div>

            {/* Sub-toggle Imagen / Tabla a mano */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-600/50 bg-[#121b2c] p-1 sm:inline-flex">
              <button
                type="button"
                onClick={() => setContentModeTab('image')}
                className={cn(
                  'rounded-lg px-4 py-1.5 text-xs font-bold transition-colors',
                  contentModeTab === 'image'
                    ? 'bg-[#1e3a5f] text-white'
                    : 'text-slate-300 hover:text-white'
                )}
              >
                Imagen
              </button>
              <button
                type="button"
                onClick={() => setContentModeTab('manual')}
                className={cn(
                  'rounded-lg px-4 py-1.5 text-xs font-bold transition-colors',
                  contentModeTab === 'manual'
                    ? 'bg-[#1e3a5f] text-white'
                    : 'text-slate-300 hover:text-white'
                )}
              >
                Tabla a mano ({roundDraft.manualStandings.length})
              </button>
            </div>

            {contentModeTab === 'image' ? (
              <div className="grid gap-4 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  {roundDraft.imageUrl ? (
                    <div className="overflow-hidden rounded-xl border border-slate-600/50 bg-[#121b2c] p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={roundDraft.imageUrl}
                        alt={`Tabla Fecha ${selectedRound}`}
                        className="mx-auto max-h-52 w-full rounded-lg bg-[#0d1422] object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-slate-500/60 bg-[#121b2c] text-xs text-slate-400">
                      Sin imagen en Fecha {selectedRound}
                    </div>
                  )}
                </div>

                <div className="space-y-3 lg:col-span-7">
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white hover:brightness-110">
                      <span>{uploadingImage ? 'Procesando...' : 'Subir imagen'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingImage}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleUploadImage(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {roundDraft.imageUrl && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveImage()}
                        className="rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2 text-xs font-bold text-red-200 transition-colors hover:bg-red-600 hover:text-white"
                      >
                        Quitar imagen
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      placeholder="O pegá URL de imagen (/images/campeonatos/...)"
                      className={cn(INPUT_CLASS, 'flex-1')}
                    />
                    <button
                      type="button"
                      onClick={() => void handleApplyImageUrl()}
                      className="rounded-xl border border-[#38bdf8]/35 bg-[#1e3a5f] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#254975]"
                    >
                      Aplicar URL
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddOrUpdateStanding}
                  className="space-y-2.5 rounded-2xl border border-slate-600/50 bg-[#121b2c] p-3.5"
                >
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <input
                      required
                      value={sPilot}
                      onChange={(e) => setSPilot(e.target.value)}
                      placeholder="Piloto"
                      className={cn(INPUT_CLASS, 'sm:col-span-2')}
                    />
                    <input
                      list={`cars-rnd-${champ.id}-${selectedRound}`}
                      value={sCar}
                      onChange={(e) => setSCar(e.target.value)}
                      placeholder="Auto"
                      className={INPUT_CLASS}
                    />
                    <datalist id={`cars-rnd-${champ.id}-${selectedRound}`}>
                      {CARS_BY_CLASS[raceClass].map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                    <input
                      type="number"
                      value={sNum}
                      onChange={(e) => setSNum(e.target.value)}
                      placeholder="Nº"
                      className={cn(INPUT_CLASS, 'tabular-nums')}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <input
                      type="number"
                      step="any"
                      value={sPts}
                      onChange={(e) => setSPts(e.target.value)}
                      placeholder="PTS"
                      className={cn(INPUT_CLASS, 'tabular-nums')}
                    />
                    <input
                      type="number"
                      min={0}
                      value={sWins}
                      onChange={(e) => setSWins(e.target.value)}
                      placeholder="Vic."
                      className={cn(INPUT_CLASS, 'tabular-nums')}
                    />
                    <input
                      type="number"
                      min={0}
                      value={sPodiums}
                      onChange={(e) => setSPodiums(e.target.value)}
                      placeholder="Pod."
                      className={cn(INPUT_CLASS, 'tabular-nums')}
                    />
                    <input
                      type="number"
                      min={0}
                      value={sFastest}
                      onChange={(e) => setSFastest(e.target.value)}
                      placeholder="VR"
                      className={cn(INPUT_CLASS, 'tabular-nums')}
                    />
                    <input
                      type="number"
                      min={0}
                      value={sStarted}
                      onChange={(e) => setSStarted(e.target.value)}
                      placeholder="PJ"
                      className={cn(INPUT_CLASS, 'tabular-nums')}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {raceClass === 'C2' ? (
                      <select
                        value={sSubLeague}
                        onChange={(e) => setSSubLeague(e.target.value as '' | SubLeague)}
                        className={cn(INPUT_CLASS, 'sm:w-52')}
                      >
                        <option value="">Sin sub-liga</option>
                        <option value="Turismo Promocional">Turismo Promocional</option>
                        <option value="ROC League">ROC League</option>
                        <option value="Silver League">Silver League</option>
                      </select>
                    ) : (
                      <span className="text-xs text-slate-400">
                        Se ordena por puntos.
                      </span>
                    )}
                    <div className="flex gap-2">
                      {editingStandingId && (
                        <button
                          type="button"
                          onClick={resetStandingForm}
                          className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-[#283a58]"
                        >
                          Cancelar
                        </button>
                      )}
                      <button
                        type="submit"
                        className="rounded-xl border border-[#38bdf8]/35 bg-[#1e3a5f] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#254975]"
                      >
                        {editingStandingId ? 'Guardar piloto' : 'Agregar piloto'}
                      </button>
                    </div>
                  </div>
                </form>

                {roundDraft.manualStandings.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-slate-600/50">
                    <table className="w-full min-w-[520px] text-left text-xs">
                      <thead className="bg-[#0f1726] font-bold uppercase text-slate-200">
                        <tr>
                          <th className="px-3 py-2">Pos</th>
                          <th className="px-3 py-2">Piloto</th>
                          <th className="px-3 py-2">Auto / #</th>
                          <th className="px-3 py-2 text-right">Vic.</th>
                          <th className="px-3 py-2 text-right">PTS</th>
                          <th className="px-3 py-2 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {roundDraft.manualStandings.map((row, idx) => (
                          <tr
                            key={row.id}
                            className="border-t border-slate-700/60 odd:bg-[#1a253a] even:bg-[#141d2e]"
                          >
                            <td className="px-3 py-2 font-bold tabular-nums text-[#38bdf8]">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2 font-semibold text-slate-50">
                              {row.pilotName}
                            </td>
                            <td className="px-3 py-2 text-slate-300">
                              {row.carModel} #{row.carNumber}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums text-slate-200">
                              {row.wins}
                            </td>
                            <td className="px-3 py-2 text-right font-extrabold tabular-nums text-[#38bdf8]">
                              {row.points}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingStandingId(row.id);
                                    setSPilot(row.pilotName);
                                    setSCar(row.carModel);
                                    setSNum(String(row.carNumber));
                                    setSPts(String(row.points));
                                    setSWins(String(row.wins));
                                    setSPodiums(String(row.podiums));
                                    setSFastest(String(row.fastestLaps));
                                    setSStarted(String(row.racesStarted));
                                    setSSubLeague(row.subLeague ?? '');
                                  }}
                                  className="rounded-lg border border-[#38bdf8]/35 bg-[#38bdf8]/15 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-[#38bdf8]/30 hover:text-white"
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Eliminar ${row.pilotName}`}
                                  onClick={() => void handleDeleteStanding(row.id)}
                                  className="rounded-lg border border-red-400/35 bg-red-500/15 p-1.5 text-red-200 hover:bg-red-600 hover:text-white"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Barra de acciones por Fecha (Guardar / Publicar / Borrar publicación) */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-600/50 pt-3.5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveRoundDraft()}
                  className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-3.5 py-2 text-xs font-bold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
                >
                  Guardar Fecha {selectedRound}
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleRoundPublish()}
                  className={cn(
                    'rounded-xl px-4 py-2 text-xs font-bold transition-colors',
                    roundDraft.isPublished
                      ? 'border border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  )}
                >
                  {roundDraft.isPublished
                    ? `Despublicar Fecha ${selectedRound}`
                    : `Publicar Fecha ${selectedRound}`}
                </button>
              </div>

              {roundHasData && (
                <button
                  type="button"
                  onClick={() => void handleDeleteRound()}
                  className="rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2 text-xs font-bold text-red-200 transition-colors hover:bg-red-600 hover:text-white"
                >
                  Borrar publicación Fecha {selectedRound}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-5 grid gap-3 rounded-2xl border border-slate-600/50 bg-[#1a253a] p-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Nombre del campeonato
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Temporada
            </label>
            <input
              value={seasonCode}
              onChange={(e) => setSeasonCode(e.target.value.toUpperCase())}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Estado
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ChampionshipStatus)}
              className={INPUT_CLASS}
            >
              <option value="active">Actual</option>
              <option value="upcoming">Próximo</option>
              <option value="finished">Finalizado</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Simulador
            </label>
            <select
              value={simulator}
              onChange={(e) => setSimulator(e.target.value as Simulator)}
              className={INPUT_CLASS}
            >
              <option value="rFactor">rFactor</option>
              <option value="Automobilista">Automobilista</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Clase
            </label>
            <select
              value={raceClass}
              onChange={(e) => setRaceClass(e.target.value as RaceClass)}
              className={INPUT_CLASS}
            >
              <option value="C1">Clase 1 (C1)</option>
              <option value="C2">Clase 2 (C2)</option>
              <option value="Automobilista">AMS</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Día y horario
            </label>
            <input
              value={raceDay}
              onChange={(e) => setRaceDay(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Arancel ARS
              </label>
              <input
                type="number"
                value={entryFeeArs}
                onChange={(e) => setEntryFeeArs(e.target.value)}
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Fechas
              </label>
              <input
                type="number"
                value={totalRounds}
                onChange={(e) => setTotalRounds(e.target.value)}
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Descripción
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex justify-end sm:col-span-2">
            <button
              type="button"
              onClick={() => void handleSaveChampDraft()}
              className="rounded-xl border border-[#38bdf8]/35 bg-[#1e3a5f] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#254975]"
            >
              Guardar detalles
            </button>
          </div>
        </div>
      )}

      {/* Barra final de publicación del campeonato */}
      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-600/50 bg-[#1a253a] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span
            className={cn(
              'inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold',
              isPublished
                ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                : 'border border-amber-400/35 bg-amber-500/15 text-amber-200'
            )}
          >
            {isPublished ? 'Publicado en /campeonatos' : 'Borrador — oculto para pilotos'}
          </span>
          <div className="mt-1">
            <Link
              href="/campeonatos"
              className="text-xs font-semibold text-[#38bdf8] underline-offset-2 hover:underline"
            >
              Ver en /campeonatos
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          {isPublished ? (
            <button
              type="button"
              onClick={() => void handleUnpublishChampionship()}
              className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/25"
            >
              Despublicar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleSaveChampDraft()}
              className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-4 py-2.5 text-xs font-bold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
            >
              Guardar borrador
            </button>
          )}

          <button
            type="button"
            onClick={() => void handlePublishChampionship()}
            className="btn-shimmer rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-110"
          >
            {isPublished ? 'Guardar y volver a publicar' : 'Publicar campeonato'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminChampionshipsManager({ onFlash }: AdminChampionshipsManagerProps) {
  const { data, refresh } = useLapsStore();
  const [createOpen, setCreateOpen] = useState(false);
  const [expandedChampId, setExpandedChampId] = useState<string | null>(null);

  // Nuevo campeonato
  const [cName, setCName] = useState('');
  const [cSeason, setCSeason] = useState('T58');
  const [cSim, setCSim] = useState<Simulator>('rFactor');
  const [cClass, setCClass] = useState<RaceClass>('C1');
  const [cStatus, setCStatus] = useState<ChampionshipStatus>('active');
  const [cDay, setCDay] = useState('Lunes 22:00 hs (ARG)');
  const [cFee, setCFee] = useState('15000');
  const [cRounds, setCRounds] = useState('4');
  const [cDesc, setCDesc] = useState('');

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!cName.trim()) return;
    const champ: Championship = {
      id: `champ-${Date.now()}`,
      slug: slugify(`${cName}-${cSeason}`),
      name: cName.trim(),
      seasonCode: cSeason.trim().toUpperCase(),
      simulator: cSim,
      raceClass: cClass,
      status: cStatus,
      raceDay: cDay.trim(),
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '2027-04-02',
      totalRounds: Number(cRounds) || 4,
      entryFeeArs: Number(cFee) || 15000,
      maxDrivers: 32,
      description: cDesc.trim() || 'Competencia 100% individual por piloto.',
      rulesSummary: [
        'Modalidad exclusivamente individual por piloto.',
        'Pago único mediante transferencia bancaria.',
      ],
      isPublished: false,
      roundTables: {},
    };
    await upsertChampionship(champ);
    await refresh();
    setCName('');
    setCDesc('');
    setCreateOpen(false);
    setExpandedChampId(champ.id);
    onFlash('Campeonato creado en borrador. Cargá las fechas 1 a 4 y luego publicalo.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-300 sm:text-sm">
          Creá el campeonato, cargá las tablas de <strong>Fecha 1 a Fecha 4</strong>,
          guardá y publicalo. Podés editar, despublicar o borrar en cualquier momento.
        </p>
        <button
          type="button"
          onClick={() => setCreateOpen((prev) => !prev)}
          className="rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-110"
        >
          {createOpen ? 'Minimizar' : '+ Nuevo campeonato'}
        </button>
      </div>

      {createOpen && (
        <form
          onSubmit={handleCreate}
          className="space-y-3 rounded-2xl border border-slate-600/50 bg-[#1a253a] p-4 sm:p-5"
        >
          <h3 className="text-base font-bold text-slate-50">Nuevo campeonato</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="Nombre (ej. Temporada 58 · Clase 1)"
              className={cn(INPUT_CLASS, 'sm:col-span-2')}
            />
            <input
              value={cSeason}
              onChange={(e) => setCSeason(e.target.value)}
              placeholder="T58"
              className={INPUT_CLASS}
            />
            <select
              value={cStatus}
              onChange={(e) => setCStatus(e.target.value as ChampionshipStatus)}
              className={INPUT_CLASS}
            >
              <option value="active">Actual</option>
              <option value="upcoming">Próximo</option>
              <option value="finished">Finalizado</option>
            </select>
            <select
              value={cSim}
              onChange={(e) => setCSim(e.target.value as Simulator)}
              className={INPUT_CLASS}
            >
              <option value="rFactor">rFactor</option>
              <option value="Automobilista">Automobilista</option>
            </select>
            <select
              value={cClass}
              onChange={(e) => setCClass(e.target.value as RaceClass)}
              className={INPUT_CLASS}
            >
              <option value="C1">Clase 1 (C1)</option>
              <option value="C2">Clase 2 (C2)</option>
              <option value="Automobilista">AMS</option>
            </select>
            <input
              value={cDay}
              onChange={(e) => setCDay(e.target.value)}
              placeholder="Día y horario"
              className={INPUT_CLASS}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                value={cFee}
                onChange={(e) => setCFee(e.target.value)}
                placeholder="Arancel"
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
              <input
                type="number"
                value={cRounds}
                onChange={(e) => setCRounds(e.target.value)}
                placeholder="Fechas"
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
            <textarea
              rows={2}
              value={cDesc}
              onChange={(e) => setCDesc(e.target.value)}
              placeholder="Descripción breve..."
              className={cn(INPUT_CLASS, 'sm:col-span-2')}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2 text-xs font-bold text-white"
            >
              Crear campeonato
            </button>
          </div>
        </form>
      )}

      {/* Lista desplegable de campeonatos (todos minimizados por defecto) */}
      <div className="space-y-3">
        {data.championships.map((champ) => {
          const isOpen = expandedChampId === champ.id;
          const isPublished = champ.isPublished === true;
          const publishedRoundsCount = ROUNDS.filter(
            (n) => champ.roundTables?.[n]?.isPublished
          ).length;

          return (
            <article
              key={champ.id}
              className={cn(
                'overflow-hidden rounded-2xl border bg-[#1a253a] transition-colors',
                isOpen ? 'border-[#38bdf8]/55 shadow-sm' : 'border-slate-600/50'
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md border border-[#38bdf8]/35 bg-[#38bdf8]/15 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                      {[champ.seasonCode, RACE_CLASS_LABELS[champ.raceClass]].filter(Boolean).join(' · ')}
                    </span>
                    <span
                      className={cn(
                        'rounded-md px-2 py-0.5 text-[10px] font-bold',
                        isPublished
                          ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                          : 'border border-amber-400/35 bg-amber-500/15 text-amber-200'
                      )}
                    >
                      {isPublished ? 'Publicado' : 'Borrador'}
                    </span>
                    <span className="rounded-md border border-slate-500/40 bg-slate-700/60 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                      {publishedRoundsCount}/4 fechas publicadas
                    </span>
                    <span className="rounded-md border border-slate-500/40 bg-slate-700/60 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                      {STATUS_LABELS[champ.status]}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-slate-50">
                    {champ.name}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {champ.raceDay} · {formatArs(champ.entryFeeArs)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedChampId(isOpen ? null : champ.id)}
                    className={cn(
                      'rounded-xl px-3.5 py-2 text-xs font-bold transition-colors',
                      isOpen
                        ? 'bg-[#1d4ed8] text-white'
                        : 'border border-[#38bdf8]/40 bg-[#38bdf8]/15 text-sky-200 hover:bg-[#38bdf8]/30 hover:text-white'
                    )}
                  >
                    {isOpen ? 'Minimizar' : 'Editar'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Eliminar ${champ.name}`}
                    onClick={async () => {
                      await deleteChampionship(champ.id);
                      if (isOpen) setExpandedChampId(null);
                      await refresh();
                      onFlash('Campeonato eliminado definitivamente.');
                    }}
                    className="rounded-xl border border-red-400/40 bg-red-500/15 p-2 text-red-200 transition-colors hover:bg-red-600 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {isOpen && (
                <ChampionshipEditorPanel
                  champ={champ}
                  onClose={() => setExpandedChampId(null)}
                  onFlash={onFlash}
                />
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
