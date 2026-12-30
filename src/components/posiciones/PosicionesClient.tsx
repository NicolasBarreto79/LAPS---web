'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpDown, Search } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { AnimatedTabs } from '@/components/motion/AnimatedTabs';
import { PageTransition } from '@/components/motion/PageTransition';
import { SpotlightCard } from '@/components/motion/SpotlightCard';
import { cn } from '@/lib/utils';
import type { RaceClass } from '@/types/laps';

type SortKey = 'points' | 'wins' | 'podiums' | 'fastestLaps';

export function PosicionesClient() {
  const { data } = useLapsStore();
  const [raceClass, setRaceClass] = useState<RaceClass>('C1');
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('points');

  const classStandings = useMemo(
    () => data.standings.filter((s) => s.raceClass === raceClass),
    [data.standings, raceClass]
  );

  const rankedAll = useMemo(
    () =>
      [...classStandings].sort((a, b) => {
        if (b[sortKey] !== a[sortKey]) return b[sortKey] - a[sortKey];
        if (b.points !== a.points) return b.points - a.points;
        return b.wins - a.wins;
      }),
    [classStandings, sortKey]
  );

  const top3 = useMemo(
    () => [...classStandings].sort((a, b) => b.points - a.points).slice(0, 3),
    [classStandings]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rankedAll;
    return rankedAll.filter(
      (row) =>
        row.pilotName.toLowerCase().includes(q) ||
        row.carModel.toLowerCase().includes(q) ||
        String(row.carNumber).includes(q) ||
        (row.subLeague?.toLowerCase().includes(q) ?? false)
    );
  }, [rankedAll, query]);

  return (
    <PageTransition className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-neon">
          Clasificación Exclusiva de Pilotos
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-txt-primary sm:text-4xl">
          Tabla de Posiciones
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-txt-secondary sm:text-base">
          Puntaje individual actualizado fecha a fecha en rFactor (C1 y C2) y Automobilista.
        </p>
      </div>

      {/* Filtros */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <AnimatedTabs<RaceClass>
          layoutId="standings-class-tabs"
          value={raceClass}
          onChange={setRaceClass}
          options={[
            { value: 'C1', label: 'Clase 1 (C1)' },
            { value: 'C2', label: 'Clase 2 (C2)' },
            { value: 'Automobilista', label: 'Automobilista' },
          ]}
        />

        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar piloto, auto o número..."
            className="w-full rounded-2xl border border-white/15 bg-[#111622] py-2.5 pl-10 pr-4 text-base text-[#F2F2F2] shadow-sm placeholder:text-slate-500 focus:border-[#438FCB] focus:outline-none focus:ring-2 focus:ring-[#438FCB]/30 sm:text-sm"
          />
        </div>
      </div>

      {/* Podio Top 3 */}
      <AnimatePresence mode="wait">
        <motion.div
          key={raceClass}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          {top3.length > 0 && (
            <div className="mt-6 grid gap-4 sm:mt-8 sm:gap-5 md:grid-cols-3">
              {top3.map((driver, idx) => (
                <SpotlightCard
                  key={driver.id}
                  className={cn(
                    'p-4 sm:p-6',
                    idx === 0 && 'border-[#438FCB]/40 bg-gradient-to-br from-[#132238] via-[#111622] to-[#111622]'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-xl px-2.5 py-1 text-xs font-bold tabular-nums',
                        idx === 0
                          ? 'bg-amber-400 text-slate-950'
                          : idx === 1
                            ? 'bg-slate-300 text-slate-900'
                            : 'bg-orange-300/85 text-slate-950'
                      )}
                    >
                      P{idx + 1}
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-slate-400">
                      #{driver.carNumber}
                    </span>
                  </div>

                  <h2 className="mt-4 text-xl font-bold tracking-tight text-[#F2F2F2] sm:text-2xl">
                    {driver.pilotName}
                  </h2>
                  <p className="text-xs text-slate-400">{driver.carModel}</p>

                  <div className="mt-5 flex flex-wrap items-end justify-between gap-2 rounded-2xl border border-white/10 bg-[#161c2a] px-3.5 py-2.5 sm:px-4 sm:py-3">
                    <div className="flex gap-4 text-xs text-slate-400">
                      <span>
                        <strong className="tabular-nums text-[#F2F2F2]">{driver.wins}</strong> Vic.
                      </span>
                      <span>
                        <strong className="tabular-nums text-[#F2F2F2]">{driver.podiums}</strong> Pod.
                      </span>
                      <span>
                        <strong className="tabular-nums text-[#F2F2F2]">{driver.fastestLaps}</strong> VR
                      </span>
                    </div>
                    <span className="text-2xl font-bold tabular-nums text-[#38bdf8]">
                      {driver.points} <span className="text-xs font-medium text-slate-400">PTS</span>
                    </span>
                  </div>
                </SpotlightCard>
              ))}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Tabla principal */}
      <div className="surface-panel mt-8 overflow-hidden rounded-3xl">
        <div className="flex items-center justify-end bg-[#161c2a] px-4 pt-2.5 text-[11px] text-slate-400 md:hidden">
          Deslizá horizontalmente para ver la tabla completa
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs sm:min-w-[760px] sm:text-sm">
            <thead className="bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[11px] font-bold uppercase tracking-wider text-white">
              <tr>
                <th className="px-3 py-3 sm:px-5 sm:py-4">Pos</th>
                <th className="px-3 py-3 sm:px-5 sm:py-4">Piloto</th>
                <th className="px-3 py-3 sm:px-5 sm:py-4">Auto / #</th>
                {raceClass === 'C2' && <th className="px-3 py-3 sm:px-5 sm:py-4">Liga C2</th>}
                <th className="px-3 py-3 text-center sm:px-5 sm:py-4">PJ</th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                  <button
                    type="button"
                    onClick={() => setSortKey('wins')}
                    className={cn(
                      'inline-flex items-center gap-1 text-white/90 hover:text-white',
                      sortKey === 'wins' && 'text-white underline underline-offset-4'
                    )}
                  >
                    Victorias <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                  <button
                    type="button"
                    onClick={() => setSortKey('podiums')}
                    className={cn(
                      'inline-flex items-center gap-1 text-white/90 hover:text-white',
                      sortKey === 'podiums' && 'text-white underline underline-offset-4'
                    )}
                  >
                    Podios <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                  <button
                    type="button"
                    onClick={() => setSortKey('fastestLaps')}
                    className={cn(
                      'inline-flex items-center gap-1 text-white/90 hover:text-white',
                      sortKey === 'fastestLaps' && 'text-white underline underline-offset-4'
                    )}
                  >
                    VR
                  </button>
                </th>
                <th className="px-3 py-3 text-right sm:px-5 sm:py-4">
                  <button
                    type="button"
                    onClick={() => setSortKey('points')}
                    className={cn(
                      'inline-flex items-center gap-1 text-white/90 hover:text-white',
                      sortKey === 'points' && 'text-white underline underline-offset-4'
                    )}
                  >
                    Puntos <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={raceClass === 'C2' ? 9 : 8}
                    className="px-5 py-10 text-center text-sm text-slate-400"
                  >
                    No se encontraron pilotos que coincidan con “{query}”.
                  </td>
                </tr>
              ) : (
                filtered.map((row, index) => (
                  <tr
                    key={row.id}
                    className="border-b border-white/[0.07] last:border-b-0 odd:bg-[#111622] even:bg-[#151b28] transition-colors hover:bg-[#438FCB]/10"
                  >
                    <td className="px-3 py-2.5 font-bold tabular-nums sm:px-5 sm:py-3.5">
                      <span
                        className={cn(
                          'inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs',
                          index === 0
                            ? 'bg-amber-400 text-slate-950'
                            : index === 1
                              ? 'bg-slate-300 text-slate-900'
                              : index === 2
                                ? 'bg-orange-300/80 text-slate-950'
                                : 'text-slate-300'
                        )}
                      >
                        {index + 1}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-sm font-semibold text-[#F2F2F2] sm:px-5 sm:py-3.5 sm:text-base">
                      {row.pilotName}
                    </td>
                    <td className="px-3 py-2.5 text-slate-300 sm:px-5 sm:py-3.5">
                      <span>{row.carModel}</span>{' '}
                      <span className="text-xs font-semibold tabular-nums text-[#38bdf8]">
                        #{row.carNumber}
                      </span>
                    </td>
                    {raceClass === 'C2' && (
                      <td className="px-3 py-2.5 sm:px-5 sm:py-3.5">
                        {row.subLeague ? (
                          <span className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-200">
                            {row.subLeague}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    )}
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-300 sm:px-5 sm:py-3.5">
                      {row.racesStarted}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-200 sm:px-5 sm:py-3.5">
                      {row.wins}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-200 sm:px-5 sm:py-3.5">
                      {row.podiums}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-300 sm:px-5 sm:py-3.5">
                      {row.fastestLaps}
                    </td>
                    <td className="px-3 py-2.5 text-right text-sm font-bold tabular-nums text-[#38bdf8] sm:px-5 sm:py-3.5 sm:text-base">
                      {row.points}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </PageTransition>
  );
}
