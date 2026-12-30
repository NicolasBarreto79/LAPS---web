'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LapsCrest } from '@/components/branding/LapsCrest';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { getLiveLeagueSchedule, type LiveLeagueScheduleState } from '@/lib/utils';

function CountdownPill({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 sm:gap-2">
      <div className="relative flex h-12 w-full items-center justify-center overflow-hidden rounded-xl bg-[#0c2348] bg-gradient-to-b from-[#1d4ed8] to-[#0c2348] shadow-sm sm:h-16 sm:rounded-2xl">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -14, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="text-xl font-extrabold tracking-tight tabular-nums text-white sm:text-3xl"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="text-[11px] font-semibold text-slate-300 sm:text-xs">{label}</span>
    </div>
  );
}

export function NextRaceCountdown() {
  const { data } = useLapsStore();
  const [state, setState] = useState<LiveLeagueScheduleState | null>(null);

  useEffect(() => {
    const compute = () =>
      getLiveLeagueSchedule(Date.now(), {
        upcomingSeasons: data.upcomingSeasons,
        championships: data.championships,
      });

    setState(compute());
    const timer = window.setInterval(() => {
      setState(compute());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [data.upcomingSeasons, data.championships]);

  const dayBox = state?.hasEvent ? state.dateParts.day : '--';
  const monthBox = state?.hasEvent ? state.dateParts.month : '--';
  const yearBox = state?.hasEvent ? state.dateParts.year2 : '--';

  const pills = [
    {
      label: 'Días',
      value: state?.hasEvent ? String(state.remaining.days).padStart(2, '0') : state ? '00' : '--',
    },
    {
      label: 'Hs',
      value: state?.hasEvent ? String(state.remaining.hours).padStart(2, '0') : state ? '00' : '--',
    },
    {
      label: 'Min',
      value: state?.hasEvent ? String(state.remaining.minutes).padStart(2, '0') : state ? '00' : '--',
    },
    {
      label: 'Seg',
      value: state?.hasEvent ? String(state.remaining.seconds).padStart(2, '0') : state ? '00' : '--',
    },
  ];

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="relative flex h-full w-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#131926] via-[#101520] to-[#0c1628] p-5 shadow-[0_18px_44px_-18px_rgba(0,0,0,0.65)] sm:rounded-3xl sm:p-8"
    >
      {/* Textura y destellos radiales suaves */}
      <div
        aria-hidden="true"
        className="telemetry-grid pointer-events-none absolute inset-0 opacity-45"
        style={{
          maskImage: 'radial-gradient(ellipse 85% 80% at 20% 20%, black 10%, transparent 78%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 80% at 20% 20%, black 10%, transparent 78%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#438FCB]/15 blur-[85px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-14 h-48 w-48 rounded-full bg-[#1d4ed8]/15 blur-[85px]"
      />

      {/* Franja superior estilo motorsport: Logo + LA PROXIMA: [DD][MM][AA] */}
      <div className="relative z-10 flex items-center gap-3">
        <LapsCrest size="sm" className="hidden sm:inline-flex" />

        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 -skew-x-6 rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] px-3 py-1.5 shadow-sm sm:px-3.5 sm:py-2">
          <div className="skew-x-6 flex items-center gap-1.5 sm:gap-2">
            {state?.isLive && (
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-white shadow-sm animate-pulse" />
            )}
            <span className="whitespace-nowrap text-xs font-extrabold uppercase tracking-wide text-white sm:text-base">
              {state?.isLive ? 'EN VIVO:' : 'LA PRÓXIMA:'}
            </span>
          </div>

          <div className="skew-x-6 flex items-center gap-1">
            {[dayBox, monthBox, yearBox].map((part, idx) => (
              <span
                key={idx}
                className="inline-flex h-8 min-w-[1.85rem] items-center justify-center rounded-md bg-white px-1 text-base font-extrabold tabular-nums text-[#0c2348] shadow-sm sm:h-9 sm:min-w-[2.1rem] sm:px-1.5 sm:text-lg"
              >
                {part}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 4 Pildoras de cuenta regresiva */}
      <div className="relative z-10 mt-5 grid grid-cols-4 gap-2 sm:mt-6 sm:gap-3.5">
        {pills.map((pill) => (
          <CountdownPill key={pill.label} value={pill.value} label={pill.label} />
        ))}
      </div>

      {/* Pie dinamico con dia, hora y categoria */}
      <div className="relative z-10 mt-4 flex flex-col items-start gap-1.5 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-[11px] font-medium text-slate-200 sm:mt-5 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-4 sm:text-xs">
        <span className="min-w-0 break-words leading-snug">
          {!state
            ? 'Cargando cronograma...'
            : !state.hasEvent
              ? 'Sin campeonatos programados por el momento'
              : state.isLive
                ? `${state.classLabel} · ${state.simulator} en pista`
                : `${state.dayName} · ${state.classLabel} (${state.simulator})${
                    state.eventTitle ? ` · ${state.eventTitle}` : ''
                  }`}
        </span>
        <span className="shrink-0 font-bold tabular-nums text-[#38bdf8]">
          {state ? state.timeRangeLabel : '—'}
        </span>
      </div>
    </motion.div>
  );
}
