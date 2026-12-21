'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import {
  CARS_BY_CLASS,
  RACE_CLASS_LABELS,
  RESULT_CATEGORY_LABELS,
  SESSION_TYPES,
  SESSION_TYPE_LABELS,
} from '@/config/league';
import {
  addResultSeason,
  deleteResultSeason,
  saveSeasonResultRounds,
  setWholeSeasonPublished,
} from '@/lib/repository';
import {
  MONTH_NAMES_ES,
  buildIsoDate,
  cn,
  compressImageToDataUrl,
  formatDateNumericAr,
  getDaysInMonth,
  parseIsoDateParts,
} from '@/lib/utils';
import type {
  ManualResultEntry,
  RaceClass,
  ResultCategory,
  ResultRound,
  ResultRoundSession,
  SessionType,
} from '@/types/laps';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 sm:text-sm';

const CATEGORIES: ResultCategory[] = [
  'general',
  'roc_league',
  'silver_league',
  'copa_laps',
];
const CLASSES: RaceClass[] = ['C1', 'C2', 'Automobilista'];
const ROUNDS: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];
const YEARS = [2024, 2025, 2026, 2027, 2028] as const;

const SESSION_ORDER: Record<SessionType, number> = {
  final_1: 0,
  final_2: 1,
  sprint: 2,
  extra_larga: 3,
};

function hasRoundContent(round: ResultRound): boolean {
  return (
    round.sessions.length > 0 ||
    Boolean(round.sanctionsImageUrl?.trim()) ||
    Boolean(round.sanctionsText?.trim()) ||
    Boolean(round.circuit?.trim())
  );
}

function buildEmptyRound(
  seasonCode: string,
  category: ResultCategory,
  raceClass: RaceClass,
  roundNumber: 1 | 2 | 3 | 4
): ResultRound {
  const effectiveClass: RaceClass = category === 'copa_laps' ? 'C2' : raceClass;
  const nowIso = new Date().toISOString();
  return {
    id: `rr-${seasonCode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${category}-${effectiveClass.toLowerCase()}-f${roundNumber}-${Date.now()}`,
    seasonCode,
    category,
    raceClass: effectiveClass,
    roundNumber,
    raceDate: nowIso.slice(0, 10),
    isPublished: false,
    sessions: [],
    createdAt: nowIso,
  };
}

function loadFourRoundsDraft(
  allRounds: ResultRound[],
  seasonCode: string,
  category: ResultCategory,
  raceClass: RaceClass
): ResultRound[] {
  const effectiveClass: RaceClass = category === 'copa_laps' ? 'C2' : raceClass;
  return ROUNDS.map((num) => {
    const existing = allRounds.find(
      (r) =>
        r.seasonCode.toUpperCase() === seasonCode.toUpperCase() &&
        r.category === category &&
        (category === 'copa_laps' || r.raceClass === effectiveClass) &&
        r.roundNumber === num
    );
    return existing
      ? structuredClone(existing)
      : buildEmptyRound(seasonCode, category, effectiveClass, num);
  });
}

function SessionInlineBlock({
  raceClass,
  session,
  onChange,
  onRemove,
  onFlash,
}: {
  raceClass: RaceClass;
  session: ResultRoundSession;
  onChange: (next: ResultRoundSession) => void;
  onRemove: () => void;
  onFlash: (message: string) => void;
}) {
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  const [mPos, setMPos] = useState(String(session.manualResults.length + 1));
  const [mNum, setMNum] = useState('');
  const [mPts, setMPts] = useState('');
  const [mPilot, setMPilot] = useState('');
  const [mCar, setMCar] = useState(CARS_BY_CLASS[raceClass][0] || '');
  const [mGap, setMGap] = useState('');
  const [mBest, setMBest] = useState('');
  const [mFastest, setMFastest] = useState(false);

  useEffect(() => {
    setMPos(String(session.manualResults.length + 1));
  }, [session.manualResults.length]);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      if (!dataUrl) return;
      onChange({
        ...session,
        images: [
          ...session.images,
          { label: SESSION_TYPE_LABELS[session.sessionType], url: dataUrl },
        ],
      });
      onFlash(
        `Imagen añadida a ${SESSION_TYPE_LABELS[session.sessionType]}. Recordá guardar o publicar.`
      );
    } finally {
      setUploading(false);
    }
  };

  const handleAddUrl = () => {
    const clean = urlInput.trim();
    if (!clean) return;
    onChange({
      ...session,
      images: [
        ...session.images,
        { label: SESSION_TYPE_LABELS[session.sessionType], url: clean },
      ],
    });
    setUrlInput('');
  };

  const handleAddRow = (e: FormEvent) => {
    e.preventDefault();
    if (!mPilot.trim()) return;
    const entry: ManualResultEntry = {
      id: `rmr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      position: Number(mPos) || session.manualResults.length + 1,
      pilotName: mPilot.trim(),
      carModel: mCar.trim() || CARS_BY_CLASS[raceClass][0] || 'Auto',
      carNumber: Number(mNum) || 0,
      totalTimeOrGap: mGap.trim() || '—',
      bestLap: mBest.trim() || '—',
      points: Number(mPts) || 0,
      isFastestLap: mFastest,
    };
    const nextRows = [...session.manualResults, entry].sort(
      (a, b) => a.position - b.position
    );
    onChange({ ...session, manualResults: nextRows });
    setMPilot('');
    setMNum('');
    setMGap('');
    setMBest('');
    setMPts('');
    setMFastest(false);
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#0c2348] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
            {SESSION_TYPE_LABELS[session.sessionType]}
          </span>
          <span className="text-xs text-slate-500">
            {session.images.length}{' '}
            {session.images.length === 1 ? 'imagen' : 'imágenes'}
            {session.manualResults.length > 0
              ? ` · ${session.manualResults.length} filas`
              : ''}
          </span>
        </div>

        <button
          type="button"
          aria-label={`Eliminar ${SESSION_TYPE_LABELS[session.sessionType]}`}
          onClick={onRemove}
          className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-600 hover:text-white"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Imágenes directo */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white hover:brightness-110">
          <span>{uploading ? 'Procesando...' : 'Subir imagen'}</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUpload(file);
              e.target.value = '';
            }}
          />
        </label>
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="O pegá una URL (/images/resultados/...)"
          className={cn(INPUT_CLASS, 'flex-1')}
        />
        <button
          type="button"
          onClick={handleAddUrl}
          className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
        >
          Agregar URL
        </button>
      </div>

      {session.images.length > 0 && (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {session.images.map((img, idx) => (
            <div
              key={`${img.label ?? 'img'}-${idx}`}
              className="overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.url}
                alt={img.label || `Imagen ${idx + 1}`}
                className="h-24 w-full rounded bg-slate-50 object-contain"
              />
              <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
                <span className="truncate text-[11px] font-medium text-slate-700">
                  {img.label || `Imagen ${idx + 1}`}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...session,
                      images: session.images.filter((_, i) => i !== idx),
                    })
                  }
                  className="rounded bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600 hover:bg-red-600 hover:text-white"
                >
                  Quitar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Desplegable opcional: Tabla a mano */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setManualOpen((prev) => !prev)}
          className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <span>Tabla a mano ({session.manualResults.length})</span>
          <span className="text-[11px] font-semibold text-slate-500">
            {manualOpen ? 'Ocultar' : 'Abrir'}
          </span>
        </button>

        {manualOpen && (
          <div className="space-y-2.5 border-t border-slate-200 p-3">
            <form onSubmit={handleAddRow} className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  value={mPos}
                  onChange={(e) => setMPos(e.target.value)}
                  placeholder="Pos"
                  className={cn(INPUT_CLASS, 'bg-slate-50 tabular-nums')}
                />
                <input
                  type="number"
                  min={0}
                  value={mNum}
                  onChange={(e) => setMNum(e.target.value)}
                  placeholder="Auto #"
                  className={cn(INPUT_CLASS, 'bg-slate-50 tabular-nums')}
                />
                <input
                  type="number"
                  step="any"
                  value={mPts}
                  onChange={(e) => setMPts(e.target.value)}
                  placeholder="Pts"
                  className={cn(INPUT_CLASS, 'bg-slate-50 tabular-nums')}
                />
              </div>
              <input
                required
                value={mPilot}
                onChange={(e) => setMPilot(e.target.value)}
                placeholder="Nombre del piloto"
                className={cn(INPUT_CLASS, 'bg-slate-50')}
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  list={`sess-cars-${session.id}`}
                  value={mCar}
                  onChange={(e) => setMCar(e.target.value)}
                  placeholder="Auto"
                  className={cn(INPUT_CLASS, 'bg-slate-50')}
                />
                <datalist id={`sess-cars-${session.id}`}>
                  {CARS_BY_CLASS[raceClass].map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                <input
                  value={mGap}
                  onChange={(e) => setMGap(e.target.value)}
                  placeholder="Tiempo / Dif."
                  className={cn(INPUT_CLASS, 'bg-slate-50 tabular-nums')}
                />
                <input
                  value={mBest}
                  onChange={(e) => setMBest(e.target.value)}
                  placeholder="Mejor vuelta"
                  className={cn(INPUT_CLASS, 'bg-slate-50 tabular-nums')}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={mFastest}
                    onChange={(e) => setMFastest(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#1d4ed8]"
                  />
                  <span>Vuelta rápida (VR)</span>
                </label>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Agregar fila
                </button>
              </div>
            </form>

            {session.manualResults.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead className="bg-slate-100 font-bold uppercase text-slate-600">
                    <tr>
                      <th className="px-2.5 py-2">Pos</th>
                      <th className="px-2.5 py-2">Piloto</th>
                      <th className="px-2.5 py-2">Auto / #</th>
                      <th className="px-2.5 py-2">Tiempo</th>
                      <th className="px-2.5 py-2 text-right">Pts</th>
                      <th className="px-2.5 py-2 text-right">Quitar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {session.manualResults.map((row) => (
                      <tr
                        key={row.id}
                        className="border-t border-slate-100 odd:bg-white even:bg-slate-50/70"
                      >
                        <td className="px-2.5 py-1.5 font-bold tabular-nums text-[#1d4ed8]">
                          {row.position}
                        </td>
                        <td className="px-2.5 py-1.5 font-semibold text-slate-900">
                          {row.pilotName}
                        </td>
                        <td className="px-2.5 py-1.5 text-slate-600">
                          {row.carModel} {row.carNumber ? `#${row.carNumber}` : ''}
                        </td>
                        <td className="px-2.5 py-1.5 tabular-nums text-slate-700">
                          {row.totalTimeOrGap}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-bold tabular-nums text-[#0c2348]">
                          {row.points}
                        </td>
                        <td className="px-2.5 py-1.5 text-right">
                          <button
                            type="button"
                            aria-label={`Eliminar fila de ${row.pilotName}`}
                            onClick={() =>
                              onChange({
                                ...session,
                                manualResults: session.manualResults.filter(
                                  (r) => r.id !== row.id
                                ),
                              })
                            }
                            className="rounded bg-red-50 p-1 text-red-600 hover:bg-red-600 hover:text-white"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function RoundBlockInSeason({
  round,
  isOpen,
  onToggle,
  onChange,
  onFlash,
}: {
  round: ResultRound;
  isOpen: boolean;
  onToggle: () => void;
  onChange: (next: ResultRound) => void;
  onFlash: (message: string) => void;
}) {
  const [sanctionsOpen, setSanctionsOpen] = useState(false);

  const dateParts = parseIsoDateParts(round.raceDate);
  const safeYear = YEARS.includes(dateParts.year as (typeof YEARS)[number])
    ? dateParts.year
    : 2026;
  const maxDay = getDaysInMonth(dateParts.month, safeYear);
  const safeDay = Math.min(dateParts.day, maxDay);

  const contentPresent = hasRoundContent(round);
  const statusLabel = round.isPublished
    ? 'Publicada'
    : contentPresent
      ? 'Guardada'
      : 'Vacía';

  const handleAddSession = (sessionType: SessionType) => {
    const newSession: ResultRoundSession = {
      id: `rs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sessionType,
      images: [],
      manualResults: [],
      createdAt: new Date().toISOString(),
    };
    const nextSessions = [...round.sessions, newSession].sort((a, b) => {
      const diff = SESSION_ORDER[a.sessionType] - SESSION_ORDER[b.sessionType];
      if (diff !== 0) return diff;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
    onChange({ ...round, sessions: nextSessions });
    if (!isOpen) onToggle();
  };

  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border bg-white transition-colors',
        isOpen ? 'border-[#1d4ed8]/35 shadow-sm' : 'border-slate-200'
      )}
    >
      {/* Cabecera de la Fecha (siempre visible dentro de la temporada) */}
      <div className="space-y-2.5 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold text-slate-900">
              Fecha {round.roundNumber}
            </span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider',
                round.isPublished
                  ? 'bg-emerald-100 text-emerald-800'
                  : contentPresent
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-500'
              )}
            >
              {statusLabel}
            </span>
            <span className="text-xs text-slate-500">
              {formatDateNumericAr(round.raceDate)}
              {round.circuit ? ` · ${round.circuit}` : ''}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggle}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            {isOpen ? 'Ocultar' : 'Editar'}
          </button>
        </div>

        {/* Chips de sesiones cargadas + botones de un clic */}
        <div className="flex flex-wrap items-center gap-1.5">
          {round.sessions.map((s) => (
            <span
              key={s.id}
              className="rounded-md bg-[#0c2348]/10 px-2 py-0.5 text-[11px] font-bold text-[#0c2348]"
            >
              {SESSION_TYPE_LABELS[s.sessionType]}
            </span>
          ))}
          <span className="hidden h-3 w-px bg-slate-200 sm:inline-block" />
          {SESSION_TYPES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => handleAddSession(st)}
              className="rounded-lg border border-[#1d4ed8]/25 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-[#0c2348] transition-colors hover:bg-[#0c2348] hover:text-white"
            >
              + {SESSION_TYPE_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Cuerpo editable de la Fecha */}
      {isOpen && (
        <div className="space-y-3 border-t border-slate-200 bg-slate-50/40 p-3.5 sm:p-4">
          {/* Fila compacta: Día / Mes / Año + Circuito */}
          <div className="grid gap-2 sm:grid-cols-12">
            <div className="grid grid-cols-3 gap-1.5 sm:col-span-6">
              <select
                aria-label={`Día Fecha ${round.roundNumber}`}
                value={safeDay}
                onChange={(e) =>
                  onChange({
                    ...round,
                    raceDate: buildIsoDate(
                      Number(e.target.value),
                      dateParts.month,
                      safeYear
                    ),
                  })
                }
                className={cn(INPUT_CLASS, 'px-2 tabular-nums')}
              >
                {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                aria-label={`Mes Fecha ${round.roundNumber}`}
                value={dateParts.month}
                onChange={(e) =>
                  onChange({
                    ...round,
                    raceDate: buildIsoDate(
                      safeDay,
                      Number(e.target.value),
                      safeYear
                    ),
                  })
                }
                className={cn(INPUT_CLASS, 'px-2')}
              >
                {MONTH_NAMES_ES.map((lbl, idx) => (
                  <option key={lbl} value={idx + 1}>
                    {lbl}
                  </option>
                ))}
              </select>
              <select
                aria-label={`Año Fecha ${round.roundNumber}`}
                value={safeYear}
                onChange={(e) =>
                  onChange({
                    ...round,
                    raceDate: buildIsoDate(
                      safeDay,
                      dateParts.month,
                      Number(e.target.value)
                    ),
                  })
                }
                className={cn(INPUT_CLASS, 'px-2 tabular-nums')}
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={round.circuit ?? ''}
              onChange={(e) => onChange({ ...round, circuit: e.target.value })}
              placeholder="Circuito (opcional)"
              className={cn(INPUT_CLASS, 'sm:col-span-6')}
            />
          </div>

          {/* Lista de sesiones */}
          {round.sessions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-center text-xs text-slate-500">
              Tocá + Final 1, + Final 2, + Sprint o + Extra Larga arriba para cargar
              resultados en Fecha {round.roundNumber}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {round.sessions.map((sess) => (
                <SessionInlineBlock
                  key={sess.id}
                  raceClass={round.raceClass}
                  session={sess}
                  onChange={(nextSess) =>
                    onChange({
                      ...round,
                      sessions: round.sessions.map((s) =>
                        s.id === sess.id ? nextSess : s
                      ),
                    })
                  }
                  onRemove={() =>
                    onChange({
                      ...round,
                      sessions: round.sessions.filter((s) => s.id !== sess.id),
                    })
                  }
                  onFlash={onFlash}
                />
              ))}
            </div>
          )}

          {/* Desplegable opcional: Sanciones de la fecha */}
          <div className="rounded-xl border border-red-200/70 bg-white">
            <button
              type="button"
              onClick={() => setSanctionsOpen((prev) => !prev)}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-bold text-red-700 hover:bg-red-50/60"
            >
              <span>
                Sanciones de Fecha {round.roundNumber}
                {round.sanctionsImageUrl || round.sanctionsText?.trim()
                  ? ' (cargadas)'
                  : ''}
              </span>
              <span className="text-[11px] font-semibold">
                {sanctionsOpen ? 'Ocultar' : 'Abrir'}
              </span>
            </button>

            {sanctionsOpen && (
              <div className="space-y-2.5 border-t border-red-100 p-3">
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100">
                    <span>Subir imagen sanciones</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const dataUrl = await compressImageToDataUrl(file);
                        if (dataUrl) {
                          onChange({ ...round, sanctionsImageUrl: dataUrl });
                          onFlash(
                            `Imagen de sanciones añadida en Fecha ${round.roundNumber}.`
                          );
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {round.sanctionsImageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({ ...round, sanctionsImageUrl: undefined })
                      }
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600"
                    >
                      Quitar imagen
                    </button>
                  )}
                </div>
                {round.sanctionsImageUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={round.sanctionsImageUrl}
                    alt={`Sanciones Fecha ${round.roundNumber}`}
                    className="max-h-40 w-full rounded-lg border border-slate-200 object-contain"
                  />
                )}
                <textarea
                  rows={2}
                  value={round.sanctionsText ?? ''}
                  onChange={(e) =>
                    onChange({ ...round, sanctionsText: e.target.value })
                  }
                  placeholder="Comunicado oficial de sanciones..."
                  className={cn(INPUT_CLASS, 'bg-slate-50')}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SeasonUnifiedPanel({
  seasonCode,
  onClose,
  onFlash,
}: {
  seasonCode: string;
  onClose: () => void;
  onFlash: (message: string) => void;
}) {
  const { data, refresh } = useLapsStore();
  const [category, setCategory] = useState<ResultCategory>('general');
  const [raceClass, setRaceClass] = useState<RaceClass>('C2');
  const [draftRounds, setDraftRounds] = useState<ResultRound[]>(() =>
    loadFourRoundsDraft(data.resultRounds, seasonCode, 'general', 'C2')
  );
  const [openRounds, setOpenRounds] = useState<Record<number, boolean>>({
    1: false,
    2: false,
    3: false,
    4: false,
  });
  const [isDirty, setIsDirty] = useState(false);

  const effectiveClass: RaceClass = category === 'copa_laps' ? 'C2' : raceClass;

  const seasonRoundsAll = useMemo(
    () =>
      data.resultRounds.filter(
        (r) => r.seasonCode.toUpperCase() === seasonCode.toUpperCase()
      ),
    [data.resultRounds, seasonCode]
  );

  const hasAnyPublishedInSeason = seasonRoundsAll.some((r) => r.isPublished);

  const switchScope = useCallback(
    async (nextCat: ResultCategory, nextCls: RaceClass) => {
      if (nextCat === category && nextCls === raceClass) return;

      let sourceRounds = data.resultRounds;
      if (isDirty) {
        saveSeasonResultRounds(
          seasonCode,
          category,
          effectiveClass,
          draftRounds,
          'keep'
        );
        await refresh();
        sourceRounds = [];
      }

      setCategory(nextCat);
      setRaceClass(nextCls);
      setIsDirty(false);
      setOpenRounds({ 1: false, 2: false, 3: false, 4: false });

      if (sourceRounds.length > 0) {
        setDraftRounds(loadFourRoundsDraft(sourceRounds, seasonCode, nextCat, nextCls));
      } else {
        // Volver a leer el store fresco despues de auto-guardar
        const { loadLocalStore } = await import('@/lib/repository');
        setDraftRounds(
          loadFourRoundsDraft(
            loadLocalStore().resultRounds,
            seasonCode,
            nextCat,
            nextCls
          )
        );
      }
    },
    [category, raceClass, isDirty, seasonCode, effectiveClass, draftRounds, data.resultRounds, refresh]
  );

  const handleUpdateRound = (roundNum: 1 | 2 | 3 | 4, nextRound: ResultRound) => {
    setDraftRounds((prev) =>
      prev.map((r) => (r.roundNumber === roundNum ? nextRound : r))
    );
    setIsDirty(true);
  };

  const handleSaveAll = async () => {
    const { saved, count } = saveSeasonResultRounds(
      seasonCode,
      category,
      effectiveClass,
      draftRounds,
      'keep'
    );
    await refresh();
    setIsDirty(false);
    onFlash(
      saved
        ? `Guardadas ${count} ${count === 1 ? 'fecha' : 'fechas'} en ${seasonCode} (${RESULT_CATEGORY_LABELS[category]}${category !== 'copa_laps' ? ` · ${RACE_CLASS_LABELS[effectiveClass]}` : ''}).`
        : 'Almacenamiento local lleno. Probá imágenes más livianas.'
    );
  };

  const handlePublishAll = async () => {
    const { saved } = saveSeasonResultRounds(
      seasonCode,
      category,
      effectiveClass,
      draftRounds,
      'publish'
    );
    const whole = setWholeSeasonPublished(seasonCode, true);
    await refresh();
    setIsDirty(false);
    setDraftRounds((prev) =>
      prev.map((r) => (hasRoundContent(r) ? { ...r, isPublished: true } : r))
    );
    onFlash(
      saved && whole.saved
        ? `Temporada ${seasonCode} publicada (${whole.count} ${whole.count === 1 ? 'fecha visible' : 'fechas visibles'} en /resultados).`
        : 'Almacenamiento local lleno.'
    );
  };

  const handleUnpublishAll = async () => {
    if (isDirty) {
      saveSeasonResultRounds(
        seasonCode,
        category,
        effectiveClass,
        draftRounds,
        'unpublish'
      );
    }
    setWholeSeasonPublished(seasonCode, false);
    await refresh();
    setIsDirty(false);
    setDraftRounds((prev) => prev.map((r) => ({ ...r, isPublished: false })));
    onFlash(`Temporada ${seasonCode} pasada a borrador.`);
  };

  return (
    <div className="space-y-4 border-t border-slate-200 bg-slate-50/70 p-4 sm:p-5">
      {/* Selector compacto de Categoría y Clase */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => void switchScope(cat, raceClass)}
              className={cn(
                'rounded-xl px-3 py-2 text-xs font-bold transition-colors',
                category === cat
                  ? 'bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              )}
            >
              {RESULT_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {category === 'copa_laps' ? (
          <span className="inline-flex items-center justify-center rounded-xl border border-[#1d4ed8]/20 bg-sky-50 px-3 py-2 text-xs font-bold text-[#0c2348]">
            C1 y C2 juntos
          </span>
        ) : (
          <div className="grid grid-cols-3 gap-1.5 sm:flex">
            {CLASSES.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => void switchScope(category, cls)}
                className={cn(
                  'rounded-xl px-3 py-2 text-xs font-bold transition-colors',
                  raceClass === cls
                    ? 'bg-[#0c2348] text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                )}
              >
                {RACE_CLASS_LABELS[cls]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Las 4 Fechas juntas en el mismo panel */}
      <div className="space-y-3">
        {draftRounds.map((round) => (
          <RoundBlockInSeason
            key={`${seasonCode}-${category}-${effectiveClass}-${round.roundNumber}`}
            round={round}
            isOpen={Boolean(openRounds[round.roundNumber])}
            onToggle={() =>
              setOpenRounds((prev) => ({
                ...prev,
                [round.roundNumber]: !prev[round.roundNumber],
              }))
            }
            onChange={(nextRound) => handleUpdateRound(round.roundNumber, nextRound)}
            onFlash={onFlash}
          />
        ))}
      </div>

      {/* Barra única inferior: guardar y publicar todo junto */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {isDirty && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
              Cambios sin guardar
            </span>
          )}
          <Link
            href="/resultados"
            className="text-xs font-semibold text-[#1d4ed8] hover:underline"
          >
            Ver en /resultados
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSaveAll()}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
          >
            Guardar todo
          </button>
          <button
            type="button"
            onClick={() => void handlePublishAll()}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            {hasAnyPublishedInSeason
              ? 'Guardar y volver a publicar'
              : 'Publicar todas las fechas'}
          </button>
          {hasAnyPublishedInSeason && (
            <button
              type="button"
              onClick={() => void handleUnpublishAll()}
              className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
            >
              Despublicar
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Minimizar
          </button>
        </div>
      </div>
    </div>
  );
}

interface AdminSessionsManagerProps {
  onFlash: (message: string) => void;
}

export function AdminSessionsManager({ onFlash }: AdminSessionsManagerProps) {
  const { data, refresh } = useLapsStore();
  const [createOpen, setCreateOpen] = useState(false);
  const [newSeasonInput, setNewSeasonInput] = useState('');
  const [expandedSeason, setExpandedSeason] = useState<string | null>(null);

  const seasons = useMemo(() => {
    const set = new Set<string>([
      ...data.resultSeasons.map((s) => s.toUpperCase()),
      ...data.resultRounds.map((r) => r.seasonCode.toUpperCase()),
    ]);
    return Array.from(set).sort((a, b) => b.localeCompare(a, 'es', { numeric: true }));
  }, [data.resultSeasons, data.resultRounds]);

  const handleCreateSeason = async (e: FormEvent) => {
    e.preventDefault();
    const clean = newSeasonInput.trim().toUpperCase();
    if (!clean) {
      onFlash('Ingresá un código de temporada (ej. T58).');
      return;
    }
    const { saved } = addResultSeason(clean);
    await refresh();
    setNewSeasonInput('');
    setCreateOpen(false);
    setExpandedSeason(clean);
    onFlash(
      saved
        ? `Temporada ${clean} creada. Ya podés cargar sus 4 fechas y publicarlas juntas.`
        : 'No se pudo guardar la temporada.'
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">
          Elegí una temporada para editar sus 4 fechas en un solo panel.
        </p>
        <button
          type="button"
          onClick={() => setCreateOpen((prev) => !prev)}
          className="rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-110"
        >
          {createOpen ? 'Cancelar' : '+ Nueva temporada'}
        </button>
      </div>

      {createOpen && (
        <form
          onSubmit={handleCreateSeason}
          className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center"
        >
          <input
            value={newSeasonInput}
            onChange={(e) => setNewSeasonInput(e.target.value.toUpperCase())}
            placeholder="Ej. T58"
            className={cn(INPUT_CLASS, 'flex-1')}
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white sm:flex-none"
            >
              Crear
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateOpen(false);
                setNewSeasonInput('');
              }}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 sm:flex-none"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {seasons.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No hay temporadas todavía. Creá una con &ldquo;+ Nueva temporada&rdquo;.
        </div>
      ) : (
        <div className="space-y-3">
          {seasons.map((seasonCode) => {
            const seasonRounds = data.resultRounds.filter(
              (r) => r.seasonCode.toUpperCase() === seasonCode
            );
            const loadedRoundNums = new Set(seasonRounds.map((r) => r.roundNumber));
            const totalSessions = seasonRounds.reduce(
              (sum, r) => sum + r.sessions.length,
              0
            );
            const isPublished = seasonRounds.some((r) => r.isPublished);
            const isOpen = expandedSeason === seasonCode;

            return (
              <article
                key={seasonCode}
                className={cn(
                  'overflow-hidden rounded-2xl border bg-white transition-colors',
                  isOpen ? 'border-[#1d4ed8]/40 shadow-sm' : 'border-slate-200'
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[#0c2348] px-2.5 py-0.5 text-xs font-extrabold text-white">
                        {seasonCode}
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                          isPublished
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        )}
                      >
                        {isPublished ? 'Publicada' : 'Borrador'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-medium text-slate-500">
                      {loadedRoundNums.size}/4 fechas cargadas · {totalSessions}{' '}
                      {totalSessions === 1 ? 'sesión' : 'sesiones'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSeason((prev) =>
                          prev === seasonCode ? null : seasonCode
                        )
                      }
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      {isOpen ? 'Minimizar' : 'Abrir'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Eliminar temporada ${seasonCode}`}
                      onClick={async () => {
                        deleteResultSeason(seasonCode);
                        await refresh();
                        if (expandedSeason === seasonCode) setExpandedSeason(null);
                        onFlash(`Temporada ${seasonCode} eliminada.`);
                      }}
                      className="rounded-xl border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <SeasonUnifiedPanel
                    seasonCode={seasonCode}
                    onClose={() => setExpandedSeason(null)}
                    onFlash={onFlash}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
