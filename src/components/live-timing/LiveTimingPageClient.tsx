'use client';

import Link from 'next/link';
import { Calendar, Clock, ExternalLink, Radio } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { LiveTimingWidget } from '@/components/home/LiveTimingWidget';
import { PageTransition } from '@/components/motion/PageTransition';
import { LEAGUE_CONFIG } from '@/config/league';

export function LiveTimingPageClient() {
  const { data } = useLapsStore();
  const sc = data.siteContent;
  const resolvedUrl = sc.liveTimingUrl || LEAGUE_CONFIG.liveTimingUrl;

  return (
    <PageTransition className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Cabecera */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="border-l-4 border-[#438FCB] pl-3.5">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Telemetría en Pista · Tiempo Real</span>
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#F2F2F2] sm:text-4xl">
            {sc.liveTimingTitle || 'Live Timing Oficial'}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
            {sc.liveTimingSubtitle ||
              'Tiempos de vuelta, sectores y sesiones en vivo desde los servidores oficiales de L.A.P.S.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/calendario"
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#F2F2F2] transition-colors hover:border-[#438FCB]/50 hover:bg-white/10 sm:text-sm"
          >
            <Calendar className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
            <span>Ver Calendario</span>
          </Link>
          <a
            href={resolvedUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-shimmer inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5 hover:brightness-110 sm:text-sm"
          >
            <span>Abrir servidor oficial</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Widget principal: tiempos estáticos + en vivo en la misma página */}
      <div className="mt-7">
        <LiveTimingWidget
          liveTimingUrl={resolvedUrl}
          headline={sc.liveTimingHeadline}
          defaultVisibleRows={30}
          layoutMode="stacked"
          refreshIntervalMs={15000}
        />
      </div>

      {/* Horarios de pista oficiales */}
      <section aria-label="Horarios de pista oficiales" className="mt-8">
        <div className="mb-3 flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Horarios de actividad oficial en pista
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {LEAGUE_CONFIG.weeklySchedule.map((slot) => (
            <div
              key={slot.raceClass}
              className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#111622] px-4 py-3.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
                  {slot.day}
                </p>
                <p className="mt-0.5 truncate text-sm font-extrabold text-[#F2F2F2]">
                  {slot.raceClass === slot.simulator
                    ? slot.raceClass
                    : `${slot.raceClass} · ${slot.simulator}`}
                </p>
              </div>
              <span className="shrink-0 rounded-xl border border-white/10 bg-[#161c2a] px-2.5 py-1 text-[11px] font-bold tabular-nums text-slate-200">
                {slot.time}
              </span>
            </div>
          ))}
        </div>
      </section>
    </PageTransition>
  );
}
