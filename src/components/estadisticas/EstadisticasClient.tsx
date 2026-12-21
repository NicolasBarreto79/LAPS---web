'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpDown, Search } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { AnimatedTabs } from '@/components/motion/AnimatedTabs';
import { PageTransition } from '@/components/motion/PageTransition';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { cn } from '@/lib/utils';
import type { HistoricalClass } from '@/types/laps';

type StatsView = 'roc' | 'silver' | 'tp' | 'wins' | 'titles';
type SortDir = 'asc' | 'desc';

const PAGE_SIZES = [10, 15, 25, 60];

export function EstadisticasClient() {
  const { data } = useLapsStore();
  const [raceClass, setRaceClass] = useState<HistoricalClass>('C2');
  const [view, setView] = useState<StatsView>('roc');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [sortField, setSortField] = useState<string>('default');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const resetPaging = () => setPage(1);

  const handleViewChange = (next: StatsView) => {
    setView(next);
    setSortField('default');
    setSortDir('desc');
    resetPaging();
  };

  const handleClassChange = (next: HistoricalClass) => {
    setRaceClass(next);
    resetPaging();
  };

  const toggleSort = (field: string) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
    resetPaging();
  };

  const leagueRows = useMemo(() => {
    if (view === 'wins' || view === 'titles') return [];
    const targetLeague =
      view === 'roc'
        ? 'ROC League'
        : view === 'silver'
          ? 'Silver League'
          : 'Turismo Promocional';

    const q = deferredQuery.trim().toLowerCase();
    const list = data.historicalChampions.filter((row) => {
      if (row.raceClass !== raceClass || row.league !== targetLeague) return false;
      if (!q) return true;
      return (
        row.seasonLabel.toLowerCase().includes(q) ||
        row.championName.toLowerCase().includes(q) ||
        row.runnerUpName.toLowerCase().includes(q) ||
        (row.thirdPlaceName?.toLowerCase().includes(q) ?? false) ||
        String(row.year).includes(q)
      );
    });

    const mult = sortDir === 'desc' ? -1 : 1;
    return [...list].sort((a, b) => {
      if (sortField === 'championName') return a.championName.localeCompare(b.championName) * mult;
      if (sortField === 'year') return (a.year - b.year) * mult;
      return (a.seasonNumber - b.seasonNumber) * mult;
    });
  }, [data.historicalChampions, raceClass, view, deferredQuery, sortField, sortDir]);

  const driverRows = useMemo(() => {
    if (view !== 'wins' && view !== 'titles') return [];
    const q = deferredQuery.trim().toLowerCase();
    const list = data.historicalDriverStats.filter((d) => {
      if (!q) return true;
      return (
        d.pilotName.toLowerCase().includes(q) ||
        d.activeSinceSeason.toLowerCase().includes(q)
      );
    });

    const mult = sortDir === 'desc' ? -1 : 1;
    return [...list].sort((a, b) => {
      if (sortField === 'pilotName') return a.pilotName.localeCompare(b.pilotName) * mult;
      if (view === 'wins') {
        if (sortField === 'winsC1') return (a.winsC1 - b.winsC1) * mult;
        if (sortField === 'winsC2') return (a.winsC2 - b.winsC2) * mult;
        if (sortField === 'winsAms') return (a.winsAms - b.winsAms) * mult;
        return (a.totalWins - b.totalWins) * mult;
      }
      if (sortField === 'titlesTp') return (a.titlesTp - b.titlesTp) * mult;
      if (sortField === 'titlesRoc') return (a.titlesRoc - b.titlesRoc) * mult;
      if (sortField === 'titlesSilver') return (a.titlesSilver - b.titlesSilver) * mult;
      if (b.totalTitles !== a.totalTitles) return (a.totalTitles - b.totalTitles) * mult;
      return (a.totalWins - b.totalWins) * mult;
    });
  }, [data.historicalDriverStats, view, deferredQuery, sortField, sortDir]);

  const activeTotal = view === 'wins' || view === 'titles' ? driverRows.length : leagueRows.length;
  const totalPages = Math.max(1, Math.ceil(activeTotal / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * pageSize;

  const pagedLeagueRows = leagueRows.slice(startIdx, startIdx + pageSize);
  const pagedDriverRows = driverRows.slice(startIdx, startIdx + pageSize);

  const summary = useMemo(() => {
    const classChamps = data.historicalChampions.filter((r) => r.raceClass === raceClass);
    const topWinner = [...data.historicalDriverStats].sort((a, b) => b.totalWins - a.totalWins)[0];
    const topChamp = [...data.historicalDriverStats].sort((a, b) => b.totalTitles - a.totalTitles)[0];
    return {
      rocCount: classChamps.filter((r) => r.league === 'ROC League').length,
      silverCount: classChamps.filter((r) => r.league === 'Silver League').length,
      tpCount: classChamps.filter((r) => r.league === 'Turismo Promocional').length,
      topWinner,
      topChamp,
    };
  }, [data.historicalChampions, data.historicalDriverStats, raceClass]);

  return (
    <PageTransition className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 sm:gap-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-neon">
            Archivo Histórico Individual
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-txt-primary sm:text-4xl">
            Estadísticas Históricas
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-txt-secondary sm:text-base">
            Historial completo de campeones, máximos ganadores y títulos por piloto desde la
            temporada T1 hasta la T56.
          </p>
        </div>

        {/* Selector principal C2 / C1 */}
        <AnimatedTabs<HistoricalClass>
          layoutId="stats-class-selector"
          value={raceClass}
          onChange={handleClassChange}
          options={[
            { value: 'C2', label: 'Clase 2 (C2)' },
            { value: 'C1', label: 'Clase 1 (C1)' },
          ]}
        />
      </div>

      {/* Cards resumen */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-4 lg:grid-cols-4">
        <SpotlightCard className="p-3.5 sm:p-5">
          <span className="text-[10px] font-medium uppercase tracking-wider text-txt-muted sm:text-[11px]">
            Temporadas {raceClass}
          </span>
          <p className="mt-1 break-words text-sm font-bold leading-tight tabular-nums text-txt-primary sm:text-xl">
            {summary.tpCount} TP · {summary.rocCount} ROC · {summary.silverCount} Silver
          </p>
        </SpotlightCard>
        <SpotlightCard className="p-3.5 sm:p-5">
          <span className="text-[10px] font-medium uppercase tracking-wider text-txt-muted sm:text-[11px]">
            Máximo Ganador Histórico
          </span>
          <p className="mt-1 break-words text-sm font-bold leading-tight text-neon sm:text-lg">
            {summary.topWinner?.pilotName ?? '—'}
          </p>
          <p className="mt-0.5 text-[11px] tabular-nums text-txt-secondary sm:text-xs">
            {summary.topWinner?.totalWins ?? 0} victorias totales
          </p>
        </SpotlightCard>
        <SpotlightCard className="p-3.5 sm:p-5">
          <span className="text-[10px] font-medium uppercase tracking-wider text-txt-muted sm:text-[11px]">
            Más Títulos en L.A.P.S.
          </span>
          <p className="mt-1 break-words text-sm font-bold leading-tight text-neon sm:text-lg">
            {summary.topChamp?.pilotName ?? '—'}
          </p>
          <p className="mt-0.5 text-[11px] tabular-nums text-txt-secondary sm:text-xs">
            {summary.topChamp?.totalTitles ?? 0} campeonatos individuales
          </p>
        </SpotlightCard>
        <SpotlightCard className="p-3.5 sm:p-5">
          <span className="text-[10px] font-medium uppercase tracking-wider text-txt-muted sm:text-[11px]">
            Pilotos Registrados
          </span>
          <p className="mt-1 text-xl font-bold tabular-nums text-txt-primary sm:text-2xl">
            {data.historicalDriverStats.length}
          </p>
        </SpotlightCard>
      </div>

      {/* Selector de sub-vista */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <AnimatedTabs<StatsView>
          layoutId="stats-view-tabs"
          size="sm"
          value={view}
          onChange={handleViewChange}
          options={[
            { value: 'roc', label: 'ROC League (T24–T56)', count: summary.rocCount },
            { value: 'silver', label: 'Silver League (T53–T56)', count: summary.silverCount },
            { value: 'tp', label: 'Turismo Promocional (T1–T56)', count: summary.tpCount },
            { value: 'wins', label: 'Máximos Ganadores' },
            { value: 'titles', label: 'Máximos Títulos' },
          ]}
        />
      </div>

      {/* Buscador y control de paginacion */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              resetPaging();
            }}
            placeholder={
              view === 'wins' || view === 'titles'
                ? 'Buscar piloto o temporada...'
                : 'Buscar piloto, temporada (ej. T42) o año...'
            }
            className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-base text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 sm:text-sm"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span>Filas por página:</span>
          <select
            aria-label="Filas por página"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              resetPaging();
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-base tabular-nums text-slate-900 shadow-sm focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 sm:text-xs"
          >
            {PAGE_SIZES.map((sz) => (
              <option key={sz} value={sz}>
                {sz}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabla dinamica */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${raceClass}-${view}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          className="surface-panel mt-5 overflow-hidden rounded-3xl"
        >
          <div className="flex items-center justify-end bg-slate-50 px-4 pt-2.5 text-[11px] text-slate-500 md:hidden">
            Deslizá horizontalmente para ver la tabla completa
          </div>
          <div className="overflow-x-auto">
            {view === 'roc' || view === 'silver' || view === 'tp' ? (
              <table className="w-full min-w-[520px] text-left text-xs sm:min-w-[680px] sm:text-sm">
                <thead className="bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[11px] font-bold uppercase tracking-wider text-white">
                  <tr>
                    <th className="px-3 py-3 sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('season')}
                        className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                      >
                        Temporada <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('year')}
                        className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                      >
                        Año <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('championName')}
                        className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                      >
                        Campeón <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 sm:px-5 sm:py-4">Subcampeón</th>
                    {view === 'tp' && <th className="px-3 py-3 sm:px-5 sm:py-4">Tercero</th>}
                  </tr>
                </thead>
                <tbody>
                  {pagedLeagueRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={view === 'tp' ? 5 : 4}
                        className="px-5 py-10 text-center text-slate-500"
                      >
                        No hay registros para el criterio de búsqueda.
                      </td>
                    </tr>
                  ) : (
                    pagedLeagueRows.map((row) => (
                      <tr
                        key={row.id}
                        className="border-b border-slate-100 last:border-b-0 odd:bg-white even:bg-slate-50/70 transition-colors hover:bg-sky-50/70"
                      >
                        <td className="px-3 py-2.5 font-bold tabular-nums text-[#1d4ed8] sm:px-5 sm:py-3">
                          {row.seasonLabel}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-slate-500 sm:px-5 sm:py-3">{row.year}</td>
                        <td className="px-3 py-2.5 text-sm font-semibold text-slate-900 sm:px-5 sm:py-3 sm:text-base">
                          {row.championName}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 sm:px-5 sm:py-3">{row.runnerUpName}</td>
                        {view === 'tp' && (
                          <td className="px-3 py-2.5 text-slate-500 sm:px-5 sm:py-3">{row.thirdPlaceName ?? '—'}</td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            ) : view === 'wins' ? (
              <table className="w-full min-w-[520px] text-left text-xs sm:min-w-[700px] sm:text-sm">
                <thead className="bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[11px] font-bold uppercase tracking-wider text-white">
                  <tr>
                    <th className="px-3 py-3 sm:px-5 sm:py-4">#</th>
                    <th className="px-3 py-3 sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('pilotName')}
                        className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                      >
                        Piloto <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-center sm:px-5 sm:py-4">Desde</th>
                    <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('winsC1')}
                        className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                      >
                        C1 <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('winsC2')}
                        className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                      >
                        C2 <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('winsAms')}
                        className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                      >
                        AMS <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('totalWins')}
                        className="inline-flex items-center gap-1 text-white"
                      >
                        Total <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pagedDriverRows.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="border-b border-slate-100 last:border-b-0 odd:bg-white even:bg-slate-50/70 transition-colors hover:bg-sky-50/70"
                    >
                      <td className="px-3 py-2.5 tabular-nums text-slate-500 sm:px-5 sm:py-3">
                        {startIdx + idx + 1}
                      </td>
                      <td className="px-3 py-2.5 text-sm font-semibold text-slate-900 sm:px-5 sm:py-3 sm:text-base">
                        {row.pilotName}
                      </td>
                      <td className="px-3 py-2.5 text-center text-xs tabular-nums text-slate-500 sm:px-5 sm:py-3">
                        {row.activeSinceSeason}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 sm:px-5 sm:py-3">
                        {row.winsC1}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 sm:px-5 sm:py-3">
                        {row.winsC2}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 sm:px-5 sm:py-3">
                        {row.winsAms}
                      </td>
                      <td className="px-3 py-2.5 text-right text-sm font-bold tabular-nums text-[#0c2348] sm:px-5 sm:py-3 sm:text-base">
                        {row.totalWins}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[520px] text-left text-xs sm:min-w-[700px] sm:text-sm">
                <thead className="bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[11px] font-bold uppercase tracking-wider text-white">
                  <tr>
                    <th className="px-3 py-3 sm:px-5 sm:py-4">#</th>
                    <th className="px-3 py-3 sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('pilotName')}
                        className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                      >
                        Piloto <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('titlesTp')}
                        className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                      >
                        Turismo Prom. <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('titlesRoc')}
                        className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                      >
                        ROC League <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('titlesSilver')}
                        className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                      >
                        Silver League <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('totalTitles')}
                        className="inline-flex items-center gap-1 text-white"
                      >
                        Total Títulos <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pagedDriverRows.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="border-b border-slate-100 last:border-b-0 odd:bg-white even:bg-slate-50/70 transition-colors hover:bg-sky-50/70"
                    >
                      <td className="px-3 py-2.5 tabular-nums text-slate-500 sm:px-5 sm:py-3">
                        {startIdx + idx + 1}
                      </td>
                      <td className="px-3 py-2.5 text-sm font-semibold text-slate-900 sm:px-5 sm:py-3 sm:text-base">
                        {row.pilotName}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 sm:px-5 sm:py-3">
                        {row.titlesTp}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 sm:px-5 sm:py-3">
                        {row.titlesRoc}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 sm:px-5 sm:py-3">
                        {row.titlesSilver}
                      </td>
                      <td
                        className={cn(
                          'px-3 py-2.5 text-right text-sm font-bold tabular-nums sm:px-5 sm:py-3 sm:text-base',
                          row.totalTitles > 0 ? 'text-[#0c2348]' : 'text-slate-400'
                        )}
                      >
                        {row.totalTitles}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Paginacion */}
          <div className="flex flex-col items-center justify-between gap-2.5 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:px-5 sm:py-3.5">
            <span className="tabular-nums">
              Mostrando {activeTotal === 0 ? 0 : startIdx + 1}–
              {Math.min(startIdx + pageSize, activeTotal)} de {activeTotal} registros
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 font-medium text-slate-800 shadow-sm transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Anterior
              </button>
              <span className="tabular-nums font-semibold text-slate-900">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 font-medium text-slate-800 shadow-sm transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Siguiente
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </PageTransition>
  );
}
