'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { AdminHistoricalImportPanel } from '@/components/admin/AdminHistoricalImportPanel';
import type { DriverStatMetric } from '@/lib/history-import';
import {
  clearAllHistoricalData,
  clearDriverMetric,
  clearDriverMetricForPilot,
  clearHistoricalChampionsScope,
  deleteHistoricalChampion,
  upsertHistoricalChampion,
  upsertHistoricalDriverStat,
} from '@/lib/repository';
import { cn, slugify } from '@/lib/utils';
import type {
  HistoricalChampion,
  HistoricalClass,
  HistoricalDriverStat,
  SubLeague,
} from '@/types/laps';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-500/60 bg-[#0d1422] px-3 py-2 text-base text-slate-100 placeholder:text-slate-400 focus:border-[#38bdf8] focus:bg-[#10192b] focus:outline-none focus:ring-2 focus:ring-[#38bdf8]/30 sm:text-sm';

const LABEL_CLASS =
  'mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-300';

type BlockKey = 'tp' | 'roc' | 'silver' | 'wins' | 'titles' | 'appearances';

function ChampionStatBlock({
  raceClass,
  league,
  title,
  showThird,
  rows,
  open,
  onToggle,
  onFlash,
}: {
  raceClass: HistoricalClass;
  league: SubLeague;
  title: string;
  showThird: boolean;
  rows: HistoricalChampion[];
  open: boolean;
  onToggle: () => void;
  onFlash: (message: string) => void;
}) {
  const { refresh } = useLapsStore();
  const [search, setSearch] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [season, setSeason] = useState('57');
  const [year, setYear] = useState('');
  const [champion, setChampion] = useState('');
  const [runnerUp, setRunnerUp] = useState('');
  const [third, setThird] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...rows]
      .filter((row) => {
        if (!q) return true;
        return (
          row.seasonLabel.toLowerCase().includes(q) ||
          row.championName.toLowerCase().includes(q) ||
          row.runnerUpName.toLowerCase().includes(q) ||
          (row.thirdPlaceName?.toLowerCase().includes(q) ?? false) ||
          String(row.year).includes(q)
        );
      })
      .sort((a, b) => b.seasonNumber - a.seasonNumber);
  }, [rows, search]);

  const resetForm = () => {
    setEditingId(null);
    setSeason('57');
    setYear('');
    setChampion('');
    setRunnerUp('');
    setThird('');
  };

  const startEdit = (row: HistoricalChampion) => {
    setImportOpen(false);
    setEditingId(row.id);
    setSeason(String(row.seasonNumber));
    setYear(row.year > 0 ? String(row.year) : '');
    setChampion(row.championName);
    setRunnerUp(row.runnerUpName);
    setThird(row.thirdPlaceName ?? '');
    setFormOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!champion.trim()) return;
    const seasonNum = Math.max(1, Number(season) || 1);
    const id =
      editingId ?? `hc-${raceClass.toLowerCase()}-${slugify(league)}-t${seasonNum}`;
    await upsertHistoricalChampion({
      id,
      raceClass,
      league,
      seasonNumber: seasonNum,
      seasonLabel: `T${seasonNum}`,
      year: year.trim() ? Number(year) || 0 : 0,
      championName: champion.trim(),
      runnerUpName: runnerUp.trim(),
      thirdPlaceName: showThird && third.trim() ? third.trim() : undefined,
    });
    await refresh();
    const wasEditing = Boolean(editingId);
    resetForm();
    setFormOpen(false);
    onFlash(
      wasEditing
        ? `Temporada T${seasonNum} actualizada en ${title}.`
        : `Temporada T${seasonNum} agregada en ${title}.`
    );
  };

  const handleDelete = async (row: HistoricalChampion) => {
    await deleteHistoricalChampion(row.id);
    await refresh();
    if (editingId === row.id) {
      resetForm();
      setFormOpen(false);
    }
    onFlash(`Registro eliminado: ${row.seasonLabel} (${title}).`);
  };

  const handleClear = async () => {
    if (rows.length === 0) return;
    const ok = window.confirm(
      `¿Vaciar los ${rows.length} registros de "${title}"? Esta acción no se puede deshacer.`
    );
    if (!ok) return;
    await clearHistoricalChampionsScope(raceClass, league);
    resetForm();
    setFormOpen(false);
    await refresh();
    onFlash(`Se vació "${title}".`);
  };

  return (
    <div className="rounded-2xl border border-slate-600/50 bg-[#1a253a]">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors hover:bg-[#1f2d45]"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="border-l-4 border-[#38bdf8] pl-2.5 text-xs font-bold tracking-tight text-slate-50 sm:text-sm">
            {title}
          </span>
          <span className="rounded-full border border-slate-500/40 bg-slate-700/60 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-slate-200">
            {rows.length} {rows.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>
        <span className="shrink-0 rounded-lg border border-slate-500/50 bg-[#1f2d45] px-3 py-1 text-[11px] font-bold text-slate-100">
          {open ? 'Minimizar' : 'Editar / Excel'}
        </span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-slate-600/50 p-4">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar temporada, piloto o año..."
              className={cn(INPUT_CLASS, 'flex-1')}
            />
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={rows.length === 0}
                onClick={() => void handleClear()}
                className="rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2 text-xs font-bold text-red-200 transition-colors hover:bg-red-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Vaciar
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setImportOpen((prev) => !prev);
                }}
                className="rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-3.5 py-2 text-xs font-bold text-sky-200 transition-colors hover:bg-[#38bdf8]/30 hover:text-white"
              >
                {importOpen ? 'Cerrar importador' : 'Importar Excel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportOpen(false);
                  if (formOpen && editingId) {
                    resetForm();
                    setFormOpen(false);
                  } else {
                    if (!formOpen) resetForm();
                    setFormOpen((prev) => !prev);
                  }
                }}
                className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white"
              >
                {formOpen ? 'Minimizar form' : '+ Agregar'}
              </button>
            </div>
          </div>

          {importOpen && (
            <AdminHistoricalImportPanel
              kind="champions"
              fixedClass={raceClass}
              fixedLeague={league}
              onClose={() => setImportOpen(false)}
              onImported={async (msg) => {
                setImportOpen(false);
                onFlash(msg);
              }}
            />
          )}

          {formOpen && (
            <form
              onSubmit={handleSave}
              className="space-y-3 rounded-2xl border border-[#38bdf8]/35 bg-[#121b2c] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-50">
                  {editingId ? `Editando T${season}` : `Agregar temporada en ${title}`}
                </h4>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setFormOpen(false);
                    }}
                    className="rounded-lg border border-slate-500/50 bg-[#1f2d45] px-3 py-1 text-xs font-semibold text-slate-100 hover:bg-[#283a58]"
                  >
                    Cancelar
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className={LABEL_CLASS}>Nº Temporada</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                    placeholder="57"
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Año (opcional)</label>
                  <input
                    type="number"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    placeholder="2026"
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Campeón</label>
                  <input
                    required
                    value={champion}
                    onChange={(e) => setChampion(e.target.value)}
                    placeholder="Nombre del campeón"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Subcampeón</label>
                  <input
                    value={runnerUp}
                    onChange={(e) => setRunnerUp(e.target.value)}
                    placeholder="Nombre del subcampeón"
                    className={INPUT_CLASS}
                  />
                </div>
                {showThird && (
                  <div className="sm:col-span-2 lg:col-span-4">
                    <label className={LABEL_CLASS}>Tercero (opcional)</label>
                    <input
                      value={third}
                      onChange={(e) => setThird(e.target.value)}
                      placeholder="Nombre del tercero"
                      className={INPUT_CLASS}
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2 text-xs font-bold text-white"
                >
                  {editingId ? 'Guardar cambios' : 'Guardar temporada'}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-600/50">
            <div className="max-h-80 overflow-y-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="sticky top-0 bg-[#0f1726] font-bold uppercase text-slate-200">
                  <tr>
                    <th className="px-3.5 py-2.5">Temp.</th>
                    <th className="px-3.5 py-2.5">Año</th>
                    <th className="px-3.5 py-2.5">Campeón</th>
                    <th className="px-3.5 py-2.5">Subcampeón</th>
                    {showThird && <th className="px-3.5 py-2.5">Tercero</th>}
                    <th className="px-3.5 py-2.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td
                        colSpan={showThird ? 6 : 5}
                        className="px-4 py-6 text-center text-slate-400"
                      >
                        No hay registros cargados en esta tabla.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((row) => (
                      <tr
                        key={row.id}
                        className="border-t border-slate-700/60 odd:bg-[#1a253a] even:bg-[#141d2e]"
                      >
                        <td className="px-3.5 py-2 font-bold tabular-nums text-[#38bdf8]">
                          {row.seasonLabel}
                        </td>
                        <td className="px-3.5 py-2 tabular-nums text-slate-300">
                          {row.year > 0 ? row.year : '—'}
                        </td>
                        <td className="px-3.5 py-2 font-semibold text-slate-50">
                          {row.championName}
                        </td>
                        <td className="px-3.5 py-2 text-slate-300">
                          {row.runnerUpName || '—'}
                        </td>
                        {showThird && (
                          <td className="px-3.5 py-2 text-slate-400">
                            {row.thirdPlaceName || '—'}
                          </td>
                        )}
                        <td className="px-3.5 py-2 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(row)}
                              className="rounded-lg border border-[#38bdf8]/35 bg-[#38bdf8]/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 transition-colors hover:bg-[#38bdf8]/30 hover:text-white"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar ${row.seasonLabel} de ${title}`}
                              onClick={() => void handleDelete(row)}
                              className="rounded-lg border border-red-400/35 bg-red-500/15 p-1.5 text-red-200 hover:bg-red-600 hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DriverMetricBlock({
  metric,
  activeClass,
  title,
  allDrivers,
  open,
  onToggle,
  onFlash,
}: {
  metric: DriverStatMetric;
  activeClass: HistoricalClass;
  title: string;
  allDrivers: HistoricalDriverStat[];
  open: boolean;
  onToggle: () => void;
  onFlash: (message: string) => void;
}) {
  const { refresh } = useLapsStore();
  const [search, setSearch] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingStat, setEditingStat] = useState<HistoricalDriverStat | null>(null);
  const [name, setName] = useState('');
  const [activeSince, setActiveSince] = useState('—');
  const [valA, setValA] = useState('0');
  const [valB, setValB] = useState('0');
  const [valC, setValC] = useState('0');

  const metricRows = useMemo(() => {
    return allDrivers.filter((d) => {
      if (metric === 'wins') return d.totalWins > 0;
      if (metric === 'titles') return d.totalTitles > 0;
      return (d.totalAppearances ?? 0) > 0;
    });
  }, [allDrivers, metric]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...metricRows]
      .filter((d) => {
        if (!q) return true;
        return (
          d.pilotName.toLowerCase().includes(q) ||
          d.activeSinceSeason.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (metric === 'wins') return b.totalWins - a.totalWins || a.pilotName.localeCompare(b.pilotName);
        if (metric === 'titles') return b.totalTitles - a.totalTitles || a.pilotName.localeCompare(b.pilotName);
        return (b.totalAppearances ?? 0) - (a.totalAppearances ?? 0) || a.pilotName.localeCompare(b.pilotName);
      });
  }, [metricRows, search, metric]);

  const labels =
    metric === 'titles'
      ? { a: 'Historia (TP)', b: 'ROC League', c: 'Silver League', total: 'Total Tít.' }
      : metric === 'wins'
        ? { a: 'Vic. C1', b: 'Vic. C2', c: 'Vic. AMS', total: 'Total Vic.' }
        : { a: 'Pres. C1', b: 'Pres. C2', c: 'Pres. AMS', total: 'Total Pres.' };

  const resetForm = () => {
    setEditingStat(null);
    setName('');
    setActiveSince('—');
    setValA('0');
    setValB('0');
    setValC('0');
  };

  const startEdit = (stat: HistoricalDriverStat) => {
    setImportOpen(false);
    setEditingStat(stat);
    setName(stat.pilotName);
    setActiveSince(stat.activeSinceSeason || '—');
    if (metric === 'wins') {
      setValA(String(stat.winsC1));
      setValB(String(stat.winsC2));
      setValC(String(stat.winsAms));
    } else if (metric === 'titles') {
      setValA(String(stat.titlesTp));
      setValB(String(stat.titlesRoc));
      setValC(String(stat.titlesSilver));
    } else {
      setValA(String(stat.appearancesC1 ?? 0));
      setValB(String(stat.appearancesC2 ?? 0));
      setValC(String(stat.appearancesAms ?? 0));
    }
    setFormOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const existing =
      editingStat ??
      allDrivers.find(
        (d) => d.pilotName.trim().toLowerCase() === cleanName.toLowerCase()
      ) ??
      null;

    const nA = Math.max(0, Number(valA) || 0);
    const nB = Math.max(0, Number(valB) || 0);
    const nC = Math.max(0, Number(valC) || 0);

    const winsC1 = metric === 'wins' ? nA : existing?.winsC1 ?? 0;
    const winsC2 = metric === 'wins' ? nB : existing?.winsC2 ?? 0;
    const winsAms = metric === 'wins' ? nC : existing?.winsAms ?? 0;
    const titlesTp = metric === 'titles' ? nA : existing?.titlesTp ?? 0;
    const titlesRoc = metric === 'titles' ? nB : existing?.titlesRoc ?? 0;
    const titlesSilver = metric === 'titles' ? nC : existing?.titlesSilver ?? 0;
    const appearancesC1 = metric === 'appearances' ? nA : existing?.appearancesC1 ?? 0;
    const appearancesC2 = metric === 'appearances' ? nB : existing?.appearancesC2 ?? 0;
    const appearancesAms = metric === 'appearances' ? nC : existing?.appearancesAms ?? 0;

    await upsertHistoricalDriverStat({
      id: existing?.id ?? `hds-${slugify(cleanName)}`,
      pilotName: cleanName,
      winsC1,
      winsC2,
      winsAms,
      totalWins: winsC1 + winsC2 + winsAms,
      titlesTp,
      titlesRoc,
      titlesSilver,
      totalTitles: titlesTp + titlesRoc + titlesSilver,
      appearancesC1,
      appearancesC2,
      appearancesAms,
      totalAppearances: appearancesC1 + appearancesC2 + appearancesAms,
      activeSinceSeason: activeSince.trim().toUpperCase() || existing?.activeSinceSeason || '—',
    });

    await refresh();
    const wasEditing = Boolean(editingStat);
    resetForm();
    setFormOpen(false);
    onFlash(
      wasEditing
        ? `${cleanName} actualizado en ${title}.`
        : `${cleanName} agregado en ${title}.`
    );
  };

  const handleDelete = async (stat: HistoricalDriverStat) => {
    await clearDriverMetricForPilot(stat.id, metric);
    await refresh();
    if (editingStat?.id === stat.id) {
      resetForm();
      setFormOpen(false);
    }
    onFlash(`${stat.pilotName} quitado de ${title}.`);
  };

  const handleClear = async () => {
    if (metricRows.length === 0) return;
    const ok = window.confirm(
      `¿Vaciar todos los valores de "${title}"? Las demás estadísticas de cada piloto se conservan.`
    );
    if (!ok) return;
    await clearDriverMetric(metric);
    resetForm();
    setFormOpen(false);
    await refresh();
    onFlash(`Se vació "${title}".`);
  };

  return (
    <div className="rounded-2xl border border-slate-600/50 bg-[#1a253a]">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors hover:bg-[#1f2d45]"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="border-l-4 border-[#38bdf8] pl-2.5 text-xs font-bold tracking-tight text-slate-50 sm:text-sm">
            {title}
          </span>
          <span className="rounded-full border border-slate-500/40 bg-slate-700/60 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-slate-200">
            {metricRows.length} {metricRows.length === 1 ? 'piloto' : 'pilotos'}
          </span>
        </div>
        <span className="shrink-0 rounded-lg border border-slate-500/50 bg-[#1f2d45] px-3 py-1 text-[11px] font-bold text-slate-100">
          {open ? 'Minimizar' : 'Editar / Excel'}
        </span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-slate-600/50 p-4">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar piloto por nombre..."
              className={cn(INPUT_CLASS, 'flex-1')}
            />
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={metricRows.length === 0}
                onClick={() => void handleClear()}
                className="rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2 text-xs font-bold text-red-200 transition-colors hover:bg-red-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Vaciar
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setImportOpen((prev) => !prev);
                }}
                className="rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-3.5 py-2 text-xs font-bold text-sky-200 transition-colors hover:bg-[#38bdf8]/30 hover:text-white"
              >
                {importOpen ? 'Cerrar importador' : 'Importar Excel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportOpen(false);
                  if (formOpen && editingStat) {
                    resetForm();
                    setFormOpen(false);
                  } else {
                    if (!formOpen) resetForm();
                    setFormOpen((prev) => !prev);
                  }
                }}
                className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white"
              >
                {formOpen ? 'Minimizar form' : '+ Agregar'}
              </button>
            </div>
          </div>

          {importOpen && (
            <AdminHistoricalImportPanel
              kind="drivers"
              fixedClass={activeClass}
              targetMetric={metric}
              onClose={() => setImportOpen(false)}
              onImported={async (msg) => {
                setImportOpen(false);
                onFlash(msg);
              }}
            />
          )}

          {formOpen && (
            <form
              onSubmit={handleSave}
              className="space-y-3 rounded-2xl border border-[#38bdf8]/35 bg-[#121b2c] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-50">
                  {editingStat ? `Editando piloto: ${editingStat.pilotName}` : `Agregar piloto en ${title}`}
                </h4>
                {editingStat && (
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setFormOpen(false);
                    }}
                    className="rounded-lg border border-slate-500/50 bg-[#1f2d45] px-3 py-1 text-xs font-semibold text-slate-100 hover:bg-[#283a58]"
                  >
                    Cancelar
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="sm:col-span-2 lg:col-span-2">
                  <label className={LABEL_CLASS}>Piloto</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nombre y apellido"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>{labels.a}</label>
                  <input
                    type="number"
                    min={0}
                    value={valA}
                    onChange={(e) => setValA(e.target.value)}
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>{labels.b}</label>
                  <input
                    type="number"
                    min={0}
                    value={valB}
                    onChange={(e) => setValB(e.target.value)}
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>{labels.c}</label>
                  <input
                    type="number"
                    min={0}
                    value={valC}
                    onChange={(e) => setValC(e.target.value)}
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Desde (opcional)</label>
                  <input
                    value={activeSince}
                    onChange={(e) => setActiveSince(e.target.value.toUpperCase())}
                    placeholder="Ej. T32"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2 text-xs font-bold text-white"
                >
                  {editingStat ? 'Guardar cambios' : 'Guardar piloto'}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-600/50">
            <div className="max-h-80 overflow-y-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="sticky top-0 bg-[#0f1726] font-bold uppercase text-slate-200">
                  <tr>
                    <th className="px-3.5 py-2.5">Piloto</th>
                    <th className="px-3.5 py-2.5 text-center">{labels.a}</th>
                    <th className="px-3.5 py-2.5 text-center">{labels.b}</th>
                    <th className="px-3.5 py-2.5 text-center">{labels.c}</th>
                    <th className="px-3.5 py-2.5 text-right">{labels.total}</th>
                    <th className="px-3.5 py-2.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                        No hay pilotos cargados en esta tabla.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((stat) => {
                      const colA =
                        metric === 'wins'
                          ? stat.winsC1
                          : metric === 'titles'
                            ? stat.titlesTp
                            : stat.appearancesC1 ?? 0;
                      const colB =
                        metric === 'wins'
                          ? stat.winsC2
                          : metric === 'titles'
                            ? stat.titlesRoc
                            : stat.appearancesC2 ?? 0;
                      const colC =
                        metric === 'wins'
                          ? stat.winsAms
                          : metric === 'titles'
                            ? stat.titlesSilver
                            : stat.appearancesAms ?? 0;
                      const colTotal =
                        metric === 'wins'
                          ? stat.totalWins
                          : metric === 'titles'
                            ? stat.totalTitles
                            : stat.totalAppearances ?? 0;

                      return (
                        <tr
                          key={stat.id}
                          className="border-t border-slate-700/60 odd:bg-[#1a253a] even:bg-[#141d2e]"
                        >
                          <td className="px-3.5 py-2 font-semibold text-slate-50">
                            {stat.pilotName}
                            {stat.activeSinceSeason && stat.activeSinceSeason !== '—' && (
                              <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                                ({stat.activeSinceSeason})
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-2 text-center tabular-nums text-slate-300">
                            {colA}
                          </td>
                          <td className="px-3.5 py-2 text-center tabular-nums text-slate-300">
                            {colB}
                          </td>
                          <td className="px-3.5 py-2 text-center tabular-nums text-slate-300">
                            {colC}
                          </td>
                          <td className="px-3.5 py-2 text-right font-extrabold tabular-nums text-[#38bdf8]">
                            {colTotal}
                          </td>
                          <td className="px-3.5 py-2 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => startEdit(stat)}
                                className="rounded-lg border border-[#38bdf8]/35 bg-[#38bdf8]/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 transition-colors hover:bg-[#38bdf8]/30 hover:text-white"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                aria-label={`Quitar ${stat.pilotName} de ${title}`}
                                onClick={() => void handleDelete(stat)}
                                className="rounded-lg border border-red-400/35 bg-red-500/15 p-1.5 text-red-200 hover:bg-red-600 hover:text-white"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface AdminHistoricalManagerProps {
  onFlash: (message: string) => void;
}

export function AdminHistoricalManager({ onFlash }: AdminHistoricalManagerProps) {
  const { data, refresh } = useLapsStore();
  const [adminClass, setAdminClass] = useState<HistoricalClass>('C2');
  const [openBlocks, setOpenBlocks] = useState<Record<BlockKey, boolean>>({
    tp: false,
    roc: false,
    silver: false,
    wins: false,
    titles: false,
    appearances: false,
  });

  const toggleBlock = (key: BlockKey) => {
    setOpenBlocks((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const classChamps = useMemo(
    () => data.historicalChampions.filter((row) => row.raceClass === adminClass),
    [data.historicalChampions, adminClass]
  );

  const tpRows = useMemo(
    () => classChamps.filter((r) => r.league === 'Turismo Promocional'),
    [classChamps]
  );
  const rocRows = useMemo(
    () => classChamps.filter((r) => r.league === 'ROC League'),
    [classChamps]
  );
  const silverRows = useMemo(
    () => classChamps.filter((r) => r.league === 'Silver League'),
    [classChamps]
  );

  const handleClearAllHistory = async () => {
    const champsCount = data.historicalChampions.length;
    const driversCount = data.historicalDriverStats.length;
    if (champsCount === 0 && driversCount === 0) return;
    const ok = window.confirm(
      `¿Eliminar TODOS los datos históricos?\n\nSe borrarán ${champsCount} registros de temporadas y ${driversCount} pilotos (victorias, títulos y presencias).\n\nEsta acción no se puede deshacer.`
    );
    if (!ok) return;
    await clearAllHistoricalData();
    await refresh();
    onFlash('Se eliminaron todos los datos históricos.');
  };

  return (
    <div className="space-y-4">
      {/* Cabecera: selector C1/C2 y borrado total */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="inline-flex gap-1 rounded-2xl border border-slate-600/50 bg-[#121b2c] p-1">
            {(['C1', 'C2'] as const).map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setAdminClass(cls)}
                className={cn(
                  'rounded-xl px-4 py-1.5 text-xs font-bold transition-colors',
                  adminClass === cls
                    ? 'bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white'
                    : 'text-slate-300 hover:text-white'
                )}
              >
                {cls}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-400">
            Elegí una estadística para agregar, editar o importar su Excel.
          </span>
        </div>

        <button
          type="button"
          disabled={
            data.historicalChampions.length === 0 &&
            data.historicalDriverStats.length === 0
          }
          onClick={() => void handleClearAllHistory()}
          className="rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2 text-xs font-bold text-red-200 transition-colors hover:bg-red-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          Eliminar todos los datos históricos
        </button>
      </div>

      {/* 6 bloques independientes, minimizados por defecto */}
      <div className="space-y-3">
        <ChampionStatBlock
          raceClass={adminClass}
          league="Turismo Promocional"
          title={`CAMPEONES DE LA HISTORIA DE LA ${adminClass}`}
          showThird
          rows={tpRows}
          open={openBlocks.tp}
          onToggle={() => toggleBlock('tp')}
          onFlash={onFlash}
        />
        <ChampionStatBlock
          raceClass={adminClass}
          league="ROC League"
          title={`CAMPEONES ROC LEAGUE (${adminClass})`}
          showThird={false}
          rows={rocRows}
          open={openBlocks.roc}
          onToggle={() => toggleBlock('roc')}
          onFlash={onFlash}
        />
        <ChampionStatBlock
          raceClass={adminClass}
          league="Silver League"
          title={`CAMPEONES SILVER LEAGUE (${adminClass})`}
          showThird={false}
          rows={silverRows}
          open={openBlocks.silver}
          onToggle={() => toggleBlock('silver')}
          onFlash={onFlash}
        />
        <DriverMetricBlock
          metric="wins"
          activeClass={adminClass}
          title="MÁXIMOS GANADORES HISTÓRICOS"
          allDrivers={data.historicalDriverStats}
          open={openBlocks.wins}
          onToggle={() => toggleBlock('wins')}
          onFlash={onFlash}
        />
        <DriverMetricBlock
          metric="titles"
          activeClass={adminClass}
          title="MÁXIMOS TÍTULOS HISTÓRICOS"
          allDrivers={data.historicalDriverStats}
          open={openBlocks.titles}
          onToggle={() => toggleBlock('titles')}
          onFlash={onFlash}
        />
        <DriverMetricBlock
          metric="appearances"
          activeClass={adminClass}
          title="MÁXIMAS PRESENCIAS HISTÓRICAS"
          allDrivers={data.historicalDriverStats}
          open={openBlocks.appearances}
          onToggle={() => toggleBlock('appearances')}
          onFlash={onFlash}
        />
      </div>
    </div>
  );
}
