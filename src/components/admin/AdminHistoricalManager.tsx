'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import {
  deleteHistoricalChampion,
  deleteHistoricalDriverStat,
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

type HistoryTab = 'champions' | 'drivers';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 sm:text-sm';

const LABEL_CLASS =
  'mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-600';

interface AdminHistoricalManagerProps {
  onFlash: (message: string) => void;
}

export function AdminHistoricalManager({ onFlash }: AdminHistoricalManagerProps) {
  const { data, refresh } = useLapsStore();
  const [tab, setTab] = useState<HistoryTab>('champions');

  // --- Campeones por temporada ---
  const [champSearch, setChampSearch] = useState('');
  const [champClassFilter, setChampClassFilter] = useState<'all' | HistoricalClass>('all');
  const [champLeagueFilter, setChampLeagueFilter] = useState<'all' | SubLeague>('all');
  const [champFormOpen, setChampFormOpen] = useState(false);
  const [editingChampId, setEditingChampId] = useState<string | null>(null);
  const [hClass, setHClass] = useState<HistoricalClass>('C2');
  const [hLeague, setHLeague] = useState<SubLeague>('ROC League');
  const [hSeason, setHSeason] = useState('57');
  const [hYear, setHYear] = useState('2026');
  const [hChamp, setHChamp] = useState('');
  const [hRunner, setHRunner] = useState('');
  const [hThird, setHThird] = useState('');

  // --- Victorias y títulos por piloto ---
  const [driverSearch, setDriverSearch] = useState('');
  const [driverFormOpen, setDriverFormOpen] = useState(false);
  const [editingStatId, setEditingStatId] = useState<string | null>(null);
  const [dName, setDName] = useState('');
  const [dWinsC1, setDWinsC1] = useState('0');
  const [dWinsC2, setDWinsC2] = useState('0');
  const [dWinsAms, setDWinsAms] = useState('0');
  const [dTitlesTp, setDTitlesTp] = useState('0');
  const [dTitlesRoc, setDTitlesRoc] = useState('0');
  const [dTitlesSilver, setDTitlesSilver] = useState('0');
  const [dActiveSince, setDActiveSince] = useState('T57');

  const resetChampForm = () => {
    setEditingChampId(null);
    setHClass('C2');
    setHLeague('ROC League');
    setHSeason('57');
    setHYear('2026');
    setHChamp('');
    setHRunner('');
    setHThird('');
  };

  const startEditChamp = (row: HistoricalChampion) => {
    setEditingChampId(row.id);
    setHClass(row.raceClass);
    setHLeague(row.league);
    setHSeason(String(row.seasonNumber));
    setHYear(String(row.year));
    setHChamp(row.championName);
    setHRunner(row.runnerUpName);
    setHThird(row.thirdPlaceName ?? '');
    setChampFormOpen(true);
  };

  const resetDriverForm = () => {
    setEditingStatId(null);
    setDName('');
    setDWinsC1('0');
    setDWinsC2('0');
    setDWinsAms('0');
    setDTitlesTp('0');
    setDTitlesRoc('0');
    setDTitlesSilver('0');
    setDActiveSince('T57');
  };

  const startEditDriver = (stat: HistoricalDriverStat) => {
    setEditingStatId(stat.id);
    setDName(stat.pilotName);
    setDWinsC1(String(stat.winsC1));
    setDWinsC2(String(stat.winsC2));
    setDWinsAms(String(stat.winsAms));
    setDTitlesTp(String(stat.titlesTp));
    setDTitlesRoc(String(stat.titlesRoc));
    setDTitlesSilver(String(stat.titlesSilver));
    setDActiveSince(stat.activeSinceSeason || 'T57');
    setDriverFormOpen(true);
  };

  const filteredChamps = useMemo(() => {
    const q = champSearch.trim().toLowerCase();
    return [...data.historicalChampions]
      .filter((row) => {
        if (champClassFilter !== 'all' && row.raceClass !== champClassFilter) return false;
        if (champLeagueFilter !== 'all' && row.league !== champLeagueFilter) return false;
        if (!q) return true;
        return (
          row.seasonLabel.toLowerCase().includes(q) ||
          row.championName.toLowerCase().includes(q) ||
          row.runnerUpName.toLowerCase().includes(q) ||
          (row.thirdPlaceName?.toLowerCase().includes(q) ?? false) ||
          String(row.year).includes(q)
        );
      })
      .sort((a, b) => b.seasonNumber - a.seasonNumber || a.raceClass.localeCompare(b.raceClass));
  }, [data.historicalChampions, champSearch, champClassFilter, champLeagueFilter]);

  const filteredDrivers = useMemo(() => {
    const q = driverSearch.trim().toLowerCase();
    return [...data.historicalDriverStats]
      .filter((d) => {
        if (!q) return true;
        return (
          d.pilotName.toLowerCase().includes(q) ||
          d.activeSinceSeason.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.totalWins - a.totalWins || b.totalTitles - a.totalTitles);
  }, [data.historicalDriverStats, driverSearch]);

  const handleSaveChamp = async (e: FormEvent) => {
    e.preventDefault();
    if (!hChamp.trim() || !hRunner.trim()) return;
    const seasonNum = Number(hSeason) || 57;
    const id =
      editingChampId ?? `hc-${hClass.toLowerCase()}-${slugify(hLeague)}-t${seasonNum}`;
    await upsertHistoricalChampion({
      id,
      raceClass: hClass,
      league: hLeague,
      seasonNumber: seasonNum,
      seasonLabel: `T${seasonNum}`,
      year: Number(hYear) || 2026,
      championName: hChamp.trim(),
      runnerUpName: hRunner.trim(),
      thirdPlaceName:
        hLeague === 'Turismo Promocional' && hThird.trim() ? hThird.trim() : undefined,
    });
    await refresh();
    const wasEditing = Boolean(editingChampId);
    resetChampForm();
    setChampFormOpen(false);
    onFlash(
      wasEditing
        ? `Temporada T${seasonNum} actualizada (${hClass} · ${hLeague}).`
        : `Temporada T${seasonNum} guardada en ${hLeague} (${hClass}).`
    );
  };

  const handleDeleteChamp = async (row: HistoricalChampion) => {
    await deleteHistoricalChampion(row.id);
    await refresh();
    if (editingChampId === row.id) {
      resetChampForm();
      setChampFormOpen(false);
    }
    onFlash(`Registro eliminado: ${row.seasonLabel} (${row.raceClass} · ${row.league}).`);
  };

  const handleSaveDriver = async (e: FormEvent) => {
    e.preventDefault();
    if (!dName.trim()) return;
    const winsC1 = Math.max(0, Number(dWinsC1) || 0);
    const winsC2 = Math.max(0, Number(dWinsC2) || 0);
    const winsAms = Math.max(0, Number(dWinsAms) || 0);
    const titlesTp = Math.max(0, Number(dTitlesTp) || 0);
    const titlesRoc = Math.max(0, Number(dTitlesRoc) || 0);
    const titlesSilver = Math.max(0, Number(dTitlesSilver) || 0);
    const id = editingStatId ?? `hds-${slugify(dName.trim())}-${Date.now()}`;

    await upsertHistoricalDriverStat({
      id,
      pilotName: dName.trim(),
      winsC1,
      winsC2,
      winsAms,
      totalWins: winsC1 + winsC2 + winsAms,
      titlesTp,
      titlesRoc,
      titlesSilver,
      totalTitles: titlesTp + titlesRoc + titlesSilver,
      activeSinceSeason: dActiveSince.trim().toUpperCase() || 'T57',
    });
    await refresh();
    const wasEditing = Boolean(editingStatId);
    resetDriverForm();
    setDriverFormOpen(false);
    onFlash(
      wasEditing
        ? `Estadísticas actualizadas para ${dName.trim()}.`
        : `Piloto ${dName.trim()} agregado al ranking histórico.`
    );
  };

  const handleDeleteDriver = async (stat: HistoricalDriverStat) => {
    await deleteHistoricalDriverStat(stat.id);
    await refresh();
    if (editingStatId === stat.id) {
      resetDriverForm();
      setDriverFormOpen(false);
    }
    onFlash(`Piloto eliminado del histórico: ${stat.pilotName}.`);
  };

  return (
    <div className="space-y-4">
      {/* Selector de subsección */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 sm:inline-flex">
        <button
          type="button"
          onClick={() => setTab('champions')}
          className={cn(
            'rounded-xl px-4 py-2 text-xs font-bold transition-colors',
            tab === 'champions'
              ? 'bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white'
              : 'text-slate-600 hover:text-slate-950'
          )}
        >
          Campeones por Temporada ({data.historicalChampions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('drivers')}
          className={cn(
            'rounded-xl px-4 py-2 text-xs font-bold transition-colors',
            tab === 'drivers'
              ? 'bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white'
              : 'text-slate-600 hover:text-slate-950'
          )}
        >
          Victorias y Títulos ({data.historicalDriverStats.length})
        </button>
      </div>

      {tab === 'champions' ? (
        <div className="space-y-3">
          {/* Búsqueda, filtros y botón cargar */}
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <input
              type="text"
              value={champSearch}
              onChange={(e) => setChampSearch(e.target.value)}
              placeholder="Buscar piloto, temporada o año..."
              className={cn(INPUT_CLASS, 'flex-1')}
            />
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <select
                aria-label="Filtrar por clase"
                value={champClassFilter}
                onChange={(e) =>
                  setChampClassFilter(e.target.value as 'all' | HistoricalClass)
                }
                className={cn(INPUT_CLASS, 'sm:w-32')}
              >
                <option value="all">Todas clases</option>
                <option value="C2">Clase 2</option>
                <option value="C1">Clase 1</option>
              </select>
              <select
                aria-label="Filtrar por liga"
                value={champLeagueFilter}
                onChange={(e) =>
                  setChampLeagueFilter(e.target.value as 'all' | SubLeague)
                }
                className={cn(INPUT_CLASS, 'sm:w-44')}
              >
                <option value="all">Todas ligas</option>
                <option value="ROC League">ROC League</option>
                <option value="Silver League">Silver League</option>
                <option value="Turismo Promocional">Turismo Promocional</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                if (champFormOpen && editingChampId) {
                  resetChampForm();
                  setChampFormOpen(false);
                } else {
                  if (!champFormOpen) resetChampForm();
                  setChampFormOpen((prev) => !prev);
                }
              }}
              className="shrink-0 rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white"
            >
              {champFormOpen ? 'Minimizar' : '+ Cargar temporada'}
            </button>
          </div>

          {champFormOpen && (
            <form
              onSubmit={handleSaveChamp}
              className="space-y-3 rounded-2xl border border-[#1d4ed8]/25 bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900">
                  {editingChampId
                    ? `Editando ${hSeason ? `T${hSeason}` : 'temporada'} (${hClass} · ${hLeague})`
                    : 'Cargar nueva temporada histórica'}
                </h4>
                {editingChampId && (
                  <button
                    type="button"
                    onClick={() => {
                      resetChampForm();
                      setChampFormOpen(false);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className={LABEL_CLASS}>Clase</label>
                  <select
                    value={hClass}
                    onChange={(e) => setHClass(e.target.value as HistoricalClass)}
                    className={INPUT_CLASS}
                  >
                    <option value="C2">Clase 2 (C2)</option>
                    <option value="C1">Clase 1 (C1)</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Liga</label>
                  <select
                    value={hLeague}
                    onChange={(e) => setHLeague(e.target.value as SubLeague)}
                    className={INPUT_CLASS}
                  >
                    <option value="ROC League">ROC League</option>
                    <option value="Silver League">Silver League</option>
                    <option value="Turismo Promocional">Turismo Promocional</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Nº Temporada</label>
                  <input
                    type="number"
                    required
                    value={hSeason}
                    onChange={(e) => setHSeason(e.target.value)}
                    placeholder="57"
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Año</label>
                  <input
                    type="number"
                    required
                    value={hYear}
                    onChange={(e) => setHYear(e.target.value)}
                    placeholder="2026"
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS}>Campeón</label>
                  <input
                    required
                    value={hChamp}
                    onChange={(e) => setHChamp(e.target.value)}
                    placeholder="Nombre del campeón"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Subcampeón</label>
                  <input
                    required
                    value={hRunner}
                    onChange={(e) => setHRunner(e.target.value)}
                    placeholder="Nombre del subcampeón"
                    className={INPUT_CLASS}
                  />
                </div>
                {hLeague === 'Turismo Promocional' && (
                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>Tercero (opcional)</label>
                    <input
                      value={hThird}
                      onChange={(e) => setHThird(e.target.value)}
                      placeholder="Nombre del tercero"
                      className={INPUT_CLASS}
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2.5 text-xs font-bold text-white"
                >
                  {editingChampId ? 'Guardar cambios' : 'Guardar registro histórico'}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <div className="max-h-[460px] overflow-y-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-3.5 py-3">Temp.</th>
                    <th className="px-3.5 py-3">Año</th>
                    <th className="px-3.5 py-3">Clase / Liga</th>
                    <th className="px-3.5 py-3">Campeón</th>
                    <th className="px-3.5 py-3">Subcampeón</th>
                    <th className="px-3.5 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredChamps.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No hay registros históricos con ese filtro.
                      </td>
                    </tr>
                  ) : (
                    filteredChamps.map((row) => (
                      <tr
                        key={row.id}
                        className="border-t border-slate-100 odd:bg-white even:bg-slate-50/70"
                      >
                        <td className="px-3.5 py-2.5 font-bold tabular-nums text-[#1d4ed8]">
                          {row.seasonLabel}
                        </td>
                        <td className="px-3.5 py-2.5 tabular-nums text-slate-600">
                          {row.year}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">
                          {row.raceClass} · {row.league}
                        </td>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                          {row.championName}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">
                          {row.runnerUpName}
                          {row.thirdPlaceName ? (
                            <span className="block text-[11px] text-slate-500">
                              3º: {row.thirdPlaceName}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditChamp(row)}
                              className="rounded-lg bg-[#1d4ed8]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#0c2348] hover:bg-[#0c2348] hover:text-white"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar ${row.seasonLabel} ${row.raceClass} ${row.league}`}
                              onClick={() => void handleDeleteChamp(row)}
                              className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-600 hover:text-white"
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
      ) : (
        <div className="space-y-3">
          {/* Búsqueda y botón cargar piloto */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={driverSearch}
              onChange={(e) => setDriverSearch(e.target.value)}
              placeholder="Buscar piloto por nombre..."
              className={cn(INPUT_CLASS, 'flex-1')}
            />
            <button
              type="button"
              onClick={() => {
                if (driverFormOpen && editingStatId) {
                  resetDriverForm();
                  setDriverFormOpen(false);
                } else {
                  if (!driverFormOpen) resetDriverForm();
                  setDriverFormOpen((prev) => !prev);
                }
              }}
              className="shrink-0 rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white"
            >
              {driverFormOpen ? 'Minimizar' : '+ Cargar piloto'}
            </button>
          </div>

          {driverFormOpen && (
            <form
              onSubmit={handleSaveDriver}
              className="space-y-3 rounded-2xl border border-[#1d4ed8]/25 bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900">
                  {editingStatId ? `Editando piloto: ${dName}` : 'Cargar piloto histórico'}
                </h4>
                {editingStatId && (
                  <button
                    type="button"
                    onClick={() => {
                      resetDriverForm();
                      setDriverFormOpen(false);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Nombre del piloto</label>
                  <input
                    required
                    value={dName}
                    onChange={(e) => setDName(e.target.value)}
                    placeholder="Nombre y apellido"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS}>Activo desde temporada</label>
                  <input
                    value={dActiveSince}
                    onChange={(e) => setDActiveSince(e.target.value.toUpperCase())}
                    placeholder="Ej. T32"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                <div>
                  <label className={LABEL_CLASS}>Vic. C1</label>
                  <input
                    type="number"
                    min={0}
                    value={dWinsC1}
                    onChange={(e) => setDWinsC1(e.target.value)}
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Vic. C2</label>
                  <input
                    type="number"
                    min={0}
                    value={dWinsC2}
                    onChange={(e) => setDWinsC2(e.target.value)}
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Vic. AMS</label>
                  <input
                    type="number"
                    min={0}
                    value={dWinsAms}
                    onChange={(e) => setDWinsAms(e.target.value)}
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Tít. TP</label>
                  <input
                    type="number"
                    min={0}
                    value={dTitlesTp}
                    onChange={(e) => setDTitlesTp(e.target.value)}
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Tít. ROC</label>
                  <input
                    type="number"
                    min={0}
                    value={dTitlesRoc}
                    onChange={(e) => setDTitlesRoc(e.target.value)}
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Tít. Silv.</label>
                  <input
                    type="number"
                    min={0}
                    value={dTitlesSilver}
                    onChange={(e) => setDTitlesSilver(e.target.value)}
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2.5 text-xs font-bold text-white"
                >
                  {editingStatId ? 'Guardar cambios' : 'Guardar piloto'}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <div className="max-h-[460px] overflow-y-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-3.5 py-3">Piloto</th>
                    <th className="px-3.5 py-3 text-center">C1 / C2 / AMS</th>
                    <th className="px-3.5 py-3 text-right">Total Vic.</th>
                    <th className="px-3.5 py-3 text-center">TP / ROC / Silv.</th>
                    <th className="px-3.5 py-3 text-right">Total Tít.</th>
                    <th className="px-3.5 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDrivers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No hay pilotos con ese filtro.
                      </td>
                    </tr>
                  ) : (
                    filteredDrivers.map((stat) => (
                      <tr
                        key={stat.id}
                        className="border-t border-slate-100 odd:bg-white even:bg-slate-50/70"
                      >
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                          {stat.pilotName}
                          <span className="ml-1.5 text-[11px] font-normal text-slate-500">
                            ({stat.activeSinceSeason})
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-center tabular-nums text-slate-600">
                          {stat.winsC1} / {stat.winsC2} / {stat.winsAms}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-extrabold tabular-nums text-[#0c2348]">
                          {stat.totalWins}
                        </td>
                        <td className="px-3.5 py-2.5 text-center tabular-nums text-slate-600">
                          {stat.titlesTp} / {stat.titlesRoc} / {stat.titlesSilver}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-extrabold tabular-nums text-[#1d4ed8]">
                          {stat.totalTitles}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditDriver(stat)}
                              className="rounded-lg bg-[#1d4ed8]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#0c2348] hover:bg-[#0c2348] hover:text-white"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar piloto ${stat.pilotName}`}
                              onClick={() => void handleDeleteDriver(stat)}
                              className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-600 hover:text-white"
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
