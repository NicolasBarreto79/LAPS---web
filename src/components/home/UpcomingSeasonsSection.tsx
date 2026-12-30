'use client';

import Link from 'next/link';
import { ArrowRight, Calendar } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';

export function UpcomingSeasonsSection() {
  const { data } = useLapsStore();
  const cards = (data.upcomingSeasons ?? []).filter((item) => item.isPublished);

  if (cards.length === 0) return null;

  const gridClass =
    cards.length === 1
      ? 'mx-auto grid max-w-2xl items-start gap-6'
      : cards.length === 2
        ? 'grid items-start gap-6 md:grid-cols-2'
        : 'grid items-start gap-6 md:grid-cols-2 lg:grid-cols-3';

  return (
    <div>
      <div className="mb-6 border-l-4 border-[#438FCB] pl-4 sm:mb-8">
        <p className="text-xs font-bold uppercase tracking-wider text-[#38bdf8] sm:text-sm">
          Campeonatos por arrancar
        </p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#F2F2F2] sm:text-4xl">
          INSCRIBITE A LA NUEVA TEMPORADA
        </h2>
        <p className="mt-1.5 text-sm font-medium text-slate-300 sm:text-base">
          Conocé los próximos campeonatos, autos y mods, calendario completo, circuitos de cada fecha y horarios.
        </p>
      </div>

      <div className={gridClass}>
        {cards.map((card) => (
          <article
            key={card.id}
            className="group flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#111622] shadow-[0_18px_44px_-18px_rgba(0,0,0,0.65)] transition-all duration-300 hover:-translate-y-1 hover:border-[#438FCB]/40 hover:shadow-[0_22px_48px_-18px_rgba(0,0,0,0.8)]"
          >
            {/* Imagen del auto o mod */}
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900 sm:aspect-[16/10]">
              {card.imageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={card.imageUrl}
                  alt={card.modName || card.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0c2348] to-[#1d4ed8] px-4 text-center text-base font-bold text-white/85">
                  {card.title}
                </div>
              )}

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05080f] via-[#05080f]/75 to-black/20"
              />

              {/* Badges superiores */}
              <div className="absolute left-3.5 right-3.5 top-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#0c2348]/95 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-sm">
                  {card.seasonCode}
                </span>
                <span className="rounded-full border border-white/25 bg-black/65 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-sm backdrop-blur-sm">
                  {card.simulator} · {card.raceClass}
                </span>
              </div>

              {/* Texto principal sobre la imagen con fondo oscuro traslúcido de alto contraste */}
              <div className="absolute inset-x-3 bottom-3 rounded-2xl border border-white/15 bg-[#05080f]/80 px-3.5 py-3 shadow-[0_10px_28px_-8px_rgba(0,0,0,0.9)] backdrop-blur-md sm:inset-x-4 sm:bottom-4 sm:px-4 sm:py-3.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#38bdf8] sm:text-sm">
                  INSCRIBITE A LA NUEVA TEMPORADA
                </p>
                <h3 className="mt-1 text-xl font-extrabold leading-tight tracking-tight text-white sm:text-2xl">
                  {card.title}
                </h3>
                {card.modName && (
                  <p className="mt-1 line-clamp-2 text-sm font-semibold text-slate-100">
                    {card.modName}
                  </p>
                )}
              </div>
            </div>

            {/* Franja de inicio y horario */}
            <div className="grid grid-cols-1 gap-2.5 border-y border-white/10 bg-[#161c2a] px-4 py-3.5 sm:grid-cols-2 sm:gap-3 sm:px-5">
              <div className="min-w-0">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
                  Inicio
                </span>
                <span className="block truncate text-sm font-bold text-[#F2F2F2] sm:text-base">
                  {card.startDateLabel}
                </span>
              </div>
              <div className="min-w-0">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
                  Horario
                </span>
                <span className="block truncate text-sm font-bold text-[#F2F2F2] sm:text-base">
                  {card.scheduleText}
                </span>
              </div>
            </div>

            {/* Detalles y acceso directo a /calendario */}
            <div className="flex flex-1 flex-col p-4 sm:p-5">
              {card.description && (
                <p className="mb-4 text-sm leading-relaxed text-slate-200 sm:text-base">
                  {card.description}
                </p>
              )}

              <Link
                href={`/calendario?clase=${card.raceClass}`}
                className="flex w-full items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#161c2a] px-4 py-3 text-left text-sm font-bold text-[#F2F2F2] transition-colors hover:border-[#438FCB]/50 hover:bg-[#1a2233] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#438FCB]/50"
              >
                <span className="inline-flex items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0 text-[#38bdf8]" aria-hidden="true" />
                  <span>Ver calendario</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  {card.rounds.length > 0 && (
                    <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-200">
                      {card.rounds.length} {card.rounds.length === 1 ? 'fecha' : 'fechas'}
                    </span>
                  )}
                  <ArrowRight className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
                </span>
              </Link>

              <div className="mt-auto pt-4">
                <Link
                  href={card.ctaHref || '/inscripcion'}
                  className="btn-shimmer inline-flex w-full items-center justify-center rounded-2xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-3.5 text-center text-sm font-extrabold uppercase tracking-wide text-white shadow-[0_6px_16px_-6px_rgba(12,35,72,0.45)] transition-transform duration-200 hover:-translate-y-0.5 hover:brightness-110 sm:text-base"
                >
                  {card.ctaLabel || 'INSCRIBITE A LA NUEVA TEMPORADA'}
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
