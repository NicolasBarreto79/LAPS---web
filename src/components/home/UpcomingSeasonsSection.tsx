'use client';

import Link from 'next/link';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { cn } from '@/lib/utils';

export function UpcomingSeasonsSection() {
  const { data } = useLapsStore();
  const cards = (data.upcomingSeasons ?? []).filter((item) => item.isPublished);

  if (cards.length === 0) return null;

  const gridClass =
    cards.length === 1
      ? 'mx-auto grid max-w-2xl gap-6'
      : cards.length === 2
        ? 'grid gap-6 md:grid-cols-2'
        : 'grid gap-6 md:grid-cols-2 lg:grid-cols-3';

  return (
    <div>
      <div className="mb-6 border-l-4 border-[#1d4ed8] pl-3.5 sm:mb-8">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#1d4ed8] sm:text-xs">
          Campeonatos por arrancar
        </p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          INSCRIBITE A LA NUEVA TEMPORADA
        </h2>
        <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
          Conocé los próximos campeonatos, autos y mods, calendario completo, circuitos de cada fecha y horarios.
        </p>
      </div>

      <div className={gridClass}>
        {cards.map((card) => (
          <article
            key={card.id}
            className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_14px_36px_-16px_rgba(15,23,42,0.14)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_22px_48px_-18px_rgba(15,23,42,0.22)]"
          >
            {/* Imagen del auto o mod */}
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
              {card.imageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={card.imageUrl}
                  alt={card.modName || card.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0c2348] to-[#1d4ed8] px-4 text-center text-sm font-bold text-white/85">
                  {card.title}
                </div>
              )}

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070d18]/92 via-[#070d18]/35 to-black/25"
              />

              {/* Badges superiores */}
              <div className="absolute left-3.5 right-3.5 top-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#0c2348]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                  {card.seasonCode}
                </span>
                <span className="rounded-full border border-white/25 bg-black/50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                  {card.simulator} · {card.raceClass}
                </span>
              </div>

              {/* Texto principal sobre la imagen */}
              <div className="absolute inset-x-4 bottom-3.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#38bdf8] sm:text-[11px]">
                  INSCRIBITE A LA NUEVA TEMPORADA
                </p>
                <h3 className="mt-0.5 text-lg font-extrabold leading-tight tracking-tight text-white sm:text-xl">
                  {card.title}
                </h3>
                {card.modName && (
                  <p className="mt-0.5 truncate text-xs font-medium text-slate-200">
                    {card.modName}
                  </p>
                )}
              </div>
            </div>

            {/* Franja de inicio y horario */}
            <div className="grid grid-cols-1 gap-2 border-y border-slate-200/80 bg-slate-50 px-4 py-3 sm:grid-cols-2 sm:gap-3 sm:px-5">
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#1d4ed8]">
                  Inicio
                </span>
                <span className="block truncate text-xs font-bold text-slate-900">
                  {card.startDateLabel}
                </span>
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#1d4ed8]">
                  Horario
                </span>
                <span className="block truncate text-xs font-bold text-slate-900">
                  {card.scheduleText}
                </span>
              </div>
            </div>

            {/* Detalles y calendario */}
            <div className="flex flex-1 flex-col p-4 sm:p-5">
              {card.description && (
                <p className="mb-4 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {card.description}
                </p>
              )}

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Calendario y circuitos
                </p>
                {card.rounds.length === 0 ? (
                  <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                    Calendario a confirmar próximamente.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {card.rounds.map((round, idx) => (
                      <li
                        key={`${card.id}-r-${round.roundNumber}-${idx}`}
                        className="flex items-start justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/75 px-3 py-2"
                      >
                        <div className="flex min-w-0 items-start gap-2">
                          <span className="mt-0.5 shrink-0 rounded-md bg-[#0c2348] px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-white">
                            F{round.roundNumber}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold leading-snug text-slate-900">
                              {round.circuit}
                            </p>
                            {round.notes && (
                              <p className="text-[10px] font-semibold text-[#1d4ed8]">
                                {round.notes}
                              </p>
                            )}
                          </div>
                        </div>
                        <span
                          className={cn(
                            'shrink-0 text-[11px] font-semibold tabular-nums text-slate-600'
                          )}
                        >
                          {round.dateLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-auto pt-4">
                <Link
                  href={card.ctaHref || '/inscripcion'}
                  className="btn-shimmer inline-flex w-full items-center justify-center rounded-2xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-3 text-center text-xs font-extrabold uppercase tracking-wide text-white shadow-[0_6px_16px_-6px_rgba(12,35,72,0.45)] transition-transform duration-200 hover:-translate-y-0.5 hover:brightness-110 sm:text-sm"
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
