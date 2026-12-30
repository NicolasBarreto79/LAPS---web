'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { ArrowUpDown, Search } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { AnimatedTabs } from '@/components/motion/AnimatedTabs';
import { PageTransition } from '@/components/motion/PageTransition';
import { cn } from '@/lib/utils';
import type { HistoricalChampion, HistoricalClass, HistoricalDriverStat } from '@/types/laps';

type SortDir = 'asc' | 'desc';

interface SortState {
  field: string;
  dir: SortDir;
}

function toggleSortState(prev: SortState, field: string): SortState {
  if (prev.field === field) {
    return { field, dir: prev.dir === 'desc' ? 'asc' : 'desc' };
  }
  return { field, dir: 'desc' };
}

function SectionHeading({
  title,
  count,
}: {
  title: string;
  count: number;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="border-l-4 border-[#438FCB] pl-3 text-base font-bold tracking-tight text-[#F2F2F2] sm:text-xl">
        {title}
      </h2>
      <span className="rounded-full border border-white/10 bg-[#111622] px-3 py-0.5 text-xs font-bold tabular-nums text-slate-300">
        {count} {count === 1 ? 'registro' : 'registros'}
      </span>
    </div>
  );
}

function ChampionsTableSection({
  title,
  rows,
  showThird,
  hasQuery,
}: {
  title: string;
  rows: HistoricalChampion[];
  showThird: boolean;
  hasQuery: boolean;
}) {
  const [sort, setSort] = useState<SortState>({ field: 'season', dir: 'desc' });

  const sortedRows = useMemo(() => {
    const mult = sort.dir === 'desc' ? -1 : 1;
    return [...rows].sort((a, b) => {
      if (sort.field === 'championName') {
        return a.championName.localeCompare(b.championName) * mult;
      }
      if (sort.field === 'year') {
        return (a.year - b.year) * mult;
      }
      return (a.seasonNumber - b.seasonNumber) * mult;
    });
  }, [rows, sort]);

  return (
    <section>
      <SectionHeading title={title} count={sortedRows.length} />
      <div className="surface-panel overflow-hidden rounded-3xl">
        <div className="flex items-center justify-end bg-[#161c2a] px-4 pt-2 text-[11px] text-slate-400 md:hidden">
          Deslizá horizontalmente para ver la tabla completa
        </div>
        <div className="max-h-[440px] overflow-auto">
          <table className="w-full min-w-[520px] text-left text-xs sm:min-w-[680px] sm:text-sm">
            <thead className="sticky top-0 z-10 bg-[#0c2348] bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[11px] font-bold uppercase tracking-wider text-white">
              <tr>
                <th className="px-3 py-3 sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'season'))}
                    className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                  >
                    Temporada <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'year'))}
                    className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                  >
                    Año <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'championName'))}
                    className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                  >
                    Campeón <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 sm:px-5 sm:py-3.5">Subcampeón</th>
                {showThird && <th className="px-3 py-3 sm:px-5 sm:py-3.5">Tercero</th>}
              </tr>
            </thead>
            <tbody>
              {sortedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={showThird ? 5 : 4}
                    className="px-5 py-8 text-center text-slate-400"
                  >
                    {hasQuery
                      ? 'No hay registros para la búsqueda.'
                      : 'No hay registros cargados.'}
                  </td>
                </tr>
              ) : (
                sortedRows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-white/[0.07] last:border-b-0 odd:bg-[#111622] even:bg-[#151b28] transition-colors hover:bg-[#438FCB]/10"
                  >
                    <td className="px-3 py-2.5 font-bold tabular-nums text-[#38bdf8] sm:px-5 sm:py-3">
                      {row.seasonLabel}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-slate-400 sm:px-5 sm:py-3">
                      {row.year > 0 ? row.year : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-sm font-semibold text-[#F2F2F2] sm:px-5 sm:py-3 sm:text-base">
                      {row.championName}
                    </td>
                    <td className="px-3 py-2.5 text-slate-300 sm:px-5 sm:py-3">
                      {row.runnerUpName || '—'}
                    </td>
                    {showThird && (
                      <td className="px-3 py-2.5 text-slate-400 sm:px-5 sm:py-3">
                        {row.thirdPlaceName ?? '—'}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function WinsTableSection({
  rows,
  raceClass,
  hasQuery,
}: {
  rows: HistoricalDriverStat[];
  raceClass: HistoricalClass;
  hasQuery: boolean;
}) {
  const [sort, setSort] = useState<SortState>({ field: 'totalWins', dir: 'desc' });

  const sortedRows = useMemo(() => {
    const mult = sort.dir === 'desc' ? -1 : 1;
    return [...rows].sort((a, b) => {
      if (sort.field === 'pilotName') return a.pilotName.localeCompare(b.pilotName) * mult;
      if (sort.field === 'winsC1') return (a.winsC1 - b.winsC1) * mult;
      if (sort.field === 'winsC2') return (a.winsC2 - b.winsC2) * mult;
      if (sort.field === 'winsAms') return (a.winsAms - b.winsAms) * mult;
      return (a.totalWins - b.totalWins) * mult;
    });
  }, [rows, sort]);

  return (
    <section>
      <SectionHeading title="MÁXIMOS GANADORES HISTÓRICOS" count={sortedRows.length} />
      <div className="surface-panel overflow-hidden rounded-3xl">
        <div className="flex items-center justify-end bg-[#161c2a] px-4 pt-2 text-[11px] text-slate-400 md:hidden">
          Deslizá horizontalmente para ver la tabla completa
        </div>
        <div className="max-h-[440px] overflow-auto">
          <table className="w-full min-w-[520px] text-left text-xs sm:min-w-[700px] sm:text-sm">
            <thead className="sticky top-0 z-10 bg-[#0c2348] bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[11px] font-bold uppercase tracking-wider text-white">
              <tr>
                <th className="px-3 py-3 sm:px-5 sm:py-3.5">#</th>
                <th className="px-3 py-3 sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'pilotName'))}
                    className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                  >
                    Piloto <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-center sm:px-5 sm:py-3.5">Desde</th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'winsC1'))}
                    className={cn(
                      'inline-flex items-center gap-1 hover:text-white',
                      raceClass === 'C1' ? 'text-white underline underline-offset-4' : 'text-white/90'
                    )}
                  >
                    C1 <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'winsC2'))}
                    className={cn(
                      'inline-flex items-center gap-1 hover:text-white',
                      raceClass === 'C2' ? 'text-white underline underline-offset-4' : 'text-white/90'
                    )}
                  >
                    C2 <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'winsAms'))}
                    className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                  >
                    AMS <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'totalWins'))}
                    className="inline-flex items-center gap-1 text-white"
                  >
                    Total <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    {hasQuery
                      ? 'No hay registros para la búsqueda.'
                      : 'No hay registros cargados.'}
                  </td>
                </tr>
              ) : (
                sortedRows.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="border-b border-white/[0.07] last:border-b-0 odd:bg-[#111622] even:bg-[#151b28] transition-colors hover:bg-[#438FCB]/10"
                  >
                    <td className="px-3 py-2.5 tabular-nums text-slate-400 sm:px-5 sm:py-3">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 text-sm font-semibold text-[#F2F2F2] sm:px-5 sm:py-3 sm:text-base">
                      {row.pilotName}
                    </td>
                    <td className="px-3 py-2.5 text-center text-xs tabular-nums text-slate-400 sm:px-5 sm:py-3">
                      {row.activeSinceSeason}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-2.5 text-right tabular-nums sm:px-5 sm:py-3',
                        raceClass === 'C1' ? 'font-bold text-[#38bdf8]' : 'text-slate-300'
                      )}
                    >
                      {row.winsC1}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-2.5 text-right tabular-nums sm:px-5 sm:py-3',
                        raceClass === 'C2' ? 'font-bold text-[#38bdf8]' : 'text-slate-300'
                      )}
                    >
                      {row.winsC2}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-300 sm:px-5 sm:py-3">
                      {row.winsAms}
                    </td>
                    <td className="px-3 py-2.5 text-right text-sm font-bold tabular-nums text-[#38bdf8] sm:px-5 sm:py-3 sm:text-base">
                      {row.totalWins}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function TitlesTableSection({
  rows,
  hasQuery,
}: {
  rows: HistoricalDriverStat[];
  hasQuery: boolean;
}) {
  const [sort, setSort] = useState<SortState>({ field: 'totalTitles', dir: 'desc' });

  const sortedRows = useMemo(() => {
    const mult = sort.dir === 'desc' ? -1 : 1;
    return [...rows].sort((a, b) => {
      if (sort.field === 'pilotName') return a.pilotName.localeCompare(b.pilotName) * mult;
      if (sort.field === 'titlesTp') return (a.titlesTp - b.titlesTp) * mult;
      if (sort.field === 'titlesRoc') return (a.titlesRoc - b.titlesRoc) * mult;
      if (sort.field === 'titlesSilver') return (a.titlesSilver - b.titlesSilver) * mult;
      if (b.totalTitles !== a.totalTitles) return (a.totalTitles - b.totalTitles) * mult;
      return (a.totalWins - b.totalWins) * mult;
    });
  }, [rows, sort]);

  return (
    <section>
      <SectionHeading title="MÁXIMOS TÍTULOS HISTÓRICOS" count={sortedRows.length} />
      <div className="surface-panel overflow-hidden rounded-3xl">
        <div className="flex items-center justify-end bg-[#161c2a] px-4 pt-2 text-[11px] text-slate-400 md:hidden">
          Deslizá horizontalmente para ver la tabla completa
        </div>
        <div className="max-h-[440px] overflow-auto">
          <table className="w-full min-w-[520px] text-left text-xs sm:min-w-[700px] sm:text-sm">
            <thead className="sticky top-0 z-10 bg-[#0c2348] bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[11px] font-bold uppercase tracking-wider text-white">
              <tr>
                <th className="px-3 py-3 sm:px-5 sm:py-3.5">#</th>
                <th className="px-3 py-3 sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'pilotName'))}
                    className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                  >
                    Piloto <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'titlesTp'))}
                    className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                  >
                    Historia (TP) <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'titlesRoc'))}
                    className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                  >
                    ROC League <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'titlesSilver'))}
                    className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                  >
                    Silver League <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'totalTitles'))}
                    className="inline-flex items-center gap-1 text-white"
                  >
                    Total Títulos <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    {hasQuery
                      ? 'No hay registros para la búsqueda.'
                      : 'No hay registros cargados.'}
                  </td>
                </tr>
              ) : (
                sortedRows.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="border-b border-white/[0.07] last:border-b-0 odd:bg-[#111622] even:bg-[#151b28] transition-colors hover:bg-[#438FCB]/10"
                  >
                    <td className="px-3 py-2.5 tabular-nums text-slate-400 sm:px-5 sm:py-3">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 text-sm font-semibold text-[#F2F2F2] sm:px-5 sm:py-3 sm:text-base">
                      {row.pilotName}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-300 sm:px-5 sm:py-3">
                      {row.titlesTp}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-300 sm:px-5 sm:py-3">
                      {row.titlesRoc}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-300 sm:px-5 sm:py-3">
                      {row.titlesSilver}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-2.5 text-right text-sm font-bold tabular-nums sm:px-5 sm:py-3 sm:text-base',
                        row.totalTitles > 0 ? 'text-[#38bdf8]' : 'text-slate-500'
                      )}
                    >
                      {row.totalTitles}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function AppearancesTableSection({
  rows,
  raceClass,
  hasQuery,
}: {
  rows: HistoricalDriverStat[];
  raceClass: HistoricalClass;
  hasQuery: boolean;
}) {
  const [sort, setSort] = useState<SortState>({ field: 'totalAppearances', dir: 'desc' });

  const sortedRows = useMemo(() => {
    const mult = sort.dir === 'desc' ? -1 : 1;
    return [...rows].sort((a, b) => {
      if (sort.field === 'pilotName') return a.pilotName.localeCompare(b.pilotName) * mult;
      if (sort.field === 'appearancesC1') {
        return ((a.appearancesC1 ?? 0) - (b.appearancesC1 ?? 0)) * mult;
      }
      if (sort.field === 'appearancesC2') {
        return ((a.appearancesC2 ?? 0) - (b.appearancesC2 ?? 0)) * mult;
      }
      if (sort.field === 'appearancesAms') {
        return ((a.appearancesAms ?? 0) - (b.appearancesAms ?? 0)) * mult;
      }
      const diff = (a.totalAppearances ?? 0) - (b.totalAppearances ?? 0);
      if (diff !== 0) return diff * mult;
      return (a.totalWins - b.totalWins) * mult;
    });
  }, [rows, sort]);

  return (
    <section>
      <SectionHeading title="MÁXIMAS PRESENCIAS HISTÓRICAS" count={sortedRows.length} />
      <div className="surface-panel overflow-hidden rounded-3xl">
        <div className="flex items-center justify-end bg-[#161c2a] px-4 pt-2 text-[11px] text-slate-400 md:hidden">
          Deslizá horizontalmente para ver la tabla completa
        </div>
        <div className="max-h-[440px] overflow-auto">
          <table className="w-full min-w-[520px] text-left text-xs sm:min-w-[700px] sm:text-sm">
            <thead className="sticky top-0 z-10 bg-[#0c2348] bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[11px] font-bold uppercase tracking-wider text-white">
              <tr>
                <th className="px-3 py-3 sm:px-5 sm:py-3.5">#</th>
                <th className="px-3 py-3 sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'pilotName'))}
                    className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                  >
                    Piloto <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-center sm:px-5 sm:py-3.5">Desde</th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'appearancesC1'))}
                    className={cn(
                      'inline-flex items-center gap-1 hover:text-white',
                      raceClass === 'C1' ? 'text-white underline underline-offset-4' : 'text-white/90'
                    )}
                  >
                    C1 <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'appearancesC2'))}
                    className={cn(
                      'inline-flex items-center gap-1 hover:text-white',
                      raceClass === 'C2' ? 'text-white underline underline-offset-4' : 'text-white/90'
                    )}
                  >
                    C2 <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'appearancesAms'))}
                    className="inline-flex items-center gap-1 text-white/90 hover:text-white"
                  >
                    AMS <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-3.5">
                  <button
                    type="button"
                    onClick={() => setSort((prev) => toggleSortState(prev, 'totalAppearances'))}
                    className="inline-flex items-center gap-1 text-white"
                  >
                    Total Presencias <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    {hasQuery
                      ? 'No hay registros para la búsqueda.'
                      : 'No hay registros cargados.'}
                  </td>
                </tr>
              ) : (
                sortedRows.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="border-b border-white/[0.07] last:border-b-0 odd:bg-[#111622] even:bg-[#151b28] transition-colors hover:bg-[#438FCB]/10"
                  >
                    <td className="px-3 py-2.5 tabular-nums text-slate-400 sm:px-5 sm:py-3">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 text-sm font-semibold text-[#F2F2F2] sm:px-5 sm:py-3 sm:text-base">
                      {row.pilotName}
                    </td>
                    <td className="px-3 py-2.5 text-center text-xs tabular-nums text-slate-400 sm:px-5 sm:py-3">
                      {row.activeSinceSeason}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-2.5 text-right tabular-nums sm:px-5 sm:py-3',
                        raceClass === 'C1' ? 'font-bold text-[#38bdf8]' : 'text-slate-300'
                      )}
                    >
                      {row.appearancesC1 ?? 0}
                    </td>
                    <td
                      className={cn(
                        'px-3 py-2.5 text-right tabular-nums sm:px-5 sm:py-3',
                        raceClass === 'C2' ? 'font-bold text-[#38bdf8]' : 'text-slate-300'
                      )}
                    >
                      {row.appearancesC2 ?? 0}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-300 sm:px-5 sm:py-3">
                      {row.appearancesAms ?? 0}
                    </td>
                    <td className="px-3 py-2.5 text-right text-sm font-bold tabular-nums text-[#38bdf8] sm:px-5 sm:py-3 sm:text-base">
                      {row.totalAppearances ?? 0}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function EstadisticasClient() {
  const { data } = useLapsStore();
  const [raceClass, setRaceClass] = useState<HistoricalClass>('C2');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const hasQuery = normalizedQuery.length > 0;

  const { tpRows, rocRows, silverRows } = useMemo(() => {
    const matchChamp = (row: HistoricalChampion) => {
      if (!normalizedQuery) return true;
      return (
        row.seasonLabel.toLowerCase().includes(normalizedQuery) ||
        row.championName.toLowerCase().includes(normalizedQuery) ||
        row.runnerUpName.toLowerCase().includes(normalizedQuery) ||
        (row.thirdPlaceName?.toLowerCase().includes(normalizedQuery) ?? false) ||
        String(row.year).includes(normalizedQuery)
      );
    };

    const forClass = data.historicalChampions.filter(
      (row) => row.raceClass === raceClass && matchChamp(row)
    );

    return {
      tpRows: forClass.filter((r) => r.league === 'Turismo Promocional'),
      rocRows: forClass.filter((r) => r.league === 'ROC League'),
      silverRows: forClass.filter((r) => r.league === 'Silver League'),
    };
  }, [data.historicalChampions, raceClass, normalizedQuery]);

  const { winsRows, titlesRows, appearancesRows } = useMemo(() => {
    const matchDriver = (d: HistoricalDriverStat) => {
      if (!normalizedQuery) return true;
      return (
        d.pilotName.toLowerCase().includes(normalizedQuery) ||
        d.activeSinceSeason.toLowerCase().includes(normalizedQuery)
      );
    };

    const matched = data.historicalDriverStats.filter(matchDriver);
    return {
      winsRows: matched.filter((d) => d.totalWins > 0),
      titlesRows: matched.filter((d) => d.totalTitles > 0),
      appearancesRows: matched.filter((d) => (d.totalAppearances ?? 0) > 0),
    };
  }, [data.historicalDriverStats, normalizedQuery]);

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
            Historial completo de campeones, máximos ganadores, títulos y presencias por piloto.
          </p>
        </div>

        <AnimatedTabs<HistoricalClass>
          layoutId="stats-class-selector"
          value={raceClass}
          onChange={setRaceClass}
          options={[
            { value: 'C1', label: 'C1' },
            { value: 'C2', label: 'C2' },
          ]}
        />
      </div>

      {/* Buscador global para todas las tablas */}
      <div className="mt-6">
        <div className="relative w-full sm:w-96">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar piloto, temporada (ej. T42) o año..."
            className="w-full rounded-2xl border border-white/15 bg-[#111622] py-2.5 pl-10 pr-4 text-base text-[#F2F2F2] shadow-sm placeholder:text-slate-500 focus:border-[#438FCB] focus:outline-none focus:ring-2 focus:ring-[#438FCB]/30 sm:text-sm"
          />
        </div>
      </div>

      {/* Todas las tablas juntas */}
      <div className="mt-6 space-y-8">
        <ChampionsTableSection
          title={`CAMPEONES DE LA HISTORIA DE LA ${raceClass}`}
          rows={tpRows}
          showThird
          hasQuery={hasQuery}
        />
        <ChampionsTableSection
          title="CAMPEONES ROC LEAGUE"
          rows={rocRows}
          showThird={false}
          hasQuery={hasQuery}
        />
        <ChampionsTableSection
          title="CAMPEONES SILVER LEAGUE"
          rows={silverRows}
          showThird={false}
          hasQuery={hasQuery}
        />
        <WinsTableSection
          rows={winsRows}
          raceClass={raceClass}
          hasQuery={hasQuery}
        />
        <TitlesTableSection
          rows={titlesRows}
          hasQuery={hasQuery}
        />
        <AppearancesTableSection
          rows={appearancesRows}
          raceClass={raceClass}
          hasQuery={hasQuery}
        />
      </div>
    </PageTransition>
  );
}
