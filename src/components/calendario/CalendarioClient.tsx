'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Calendar, Clock, MapPin } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { PageTransition } from '@/components/motion/PageTransition';
import { cn } from '@/lib/utils';
import type { RaceClass, Simulator } from '@/types/laps';

type ClassFilter = RaceClass;

interface ParsedRoundDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  sortKey: number; // YYYYMMDD
  utcMidnightMs: number;
}

interface FormattedDateParts {
  fullDate: string;
  compactDate: string;
}

interface CalendarEventItem {
  id: string;
  seasonId: string;
  seasonTitle: string;
  seasonCode: string;
  simulator: Simulator;
  raceClass: RaceClass;
  modName: string;
  scheduleText: string;
  timeLabel: string;
  ctaHref: string;
  roundNumber: number;
  dateLabel: string;
  circuit: string;
  notes?: string;
  parsedDate: ParsedRoundDate | null;
}

const WEEKDAYS_CAP = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;

const WEEKDAYS_SHORT = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'] as const;

const MONTHS_LOWER = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

const MONTHS_SHORT = [
  'ENE',
  'FEB',
  'MAR',
  'ABR',
  'MAY',
  'JUN',
  'JUL',
  'AGO',
  'SEP',
  'OCT',
  'NOV',
  'DIC',
] as const;

const CLASS_LABEL_MAP: Record<RaceClass, string> = {
  C1: 'Clase 1',
  C2: 'Clase 2',
  Automobilista: 'AMS',
};

const FILTER_OPTIONS: Array<{ value: ClassFilter; label: string }> = [
  { value: 'C1', label: 'Clase 1' },
  { value: 'C2', label: 'Clase 2' },
  { value: 'Automobilista', label: 'AMS' },
];

function parseRoundDate(dateLabel: string): ParsedRoundDate | null {
  const clean = (dateLabel || '').trim();
  if (!clean) return null;

  let day = 0;
  let month = 0;
  let year = 0;

  const dmyMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(clean);
  if (dmyMatch) {
    day = Number(dmyMatch[1]);
    month = Number(dmyMatch[2]);
    year = Number(dmyMatch[3]);
  } else {
    const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(clean);
    if (isoMatch) {
      year = Number(isoMatch[1]);
      month = Number(isoMatch[2]);
      day = Number(isoMatch[3]);
    }
  }

  if (!year || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    year,
    month,
    day,
    sortKey: year * 10000 + month * 100 + day,
    utcMidnightMs: Date.UTC(year, month - 1, day),
  };
}

function formatDatePartsEs(parsed: ParsedRoundDate): FormattedDateParts {
  const d = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0));
  const weekdayIdx = d.getUTCDay();
  const monthIdx = parsed.month - 1;
  return {
    fullDate: `${WEEKDAYS_CAP[weekdayIdx]} ${parsed.day} de ${MONTHS_LOWER[monthIdx]} de ${parsed.year}`,
    compactDate: `${WEEKDAYS_SHORT[weekdayIdx]} ${parsed.day} ${MONTHS_SHORT[monthIdx]} · ${parsed.year}`,
  };
}

function extractTimeLabel(scheduleText: string): string {
  const match = /\b(\d{1,2}:\d{2})\b/.exec(scheduleText || '');
  return match ? `${match[1]} hs (ARG)` : '22:00 hs (ARG)';
}

function getTodayArtUtcMidnightMs(): number {
  const ART_OFFSET_MS = 3 * 60 * 60 * 1000;
  const artNow = new Date(Date.now() - ART_OFFSET_MS);
  return Date.UTC(
    artNow.getUTCFullYear(),
    artNow.getUTCMonth(),
    artNow.getUTCDate()
  );
}

function getDaysUntilArt(
  parsed: ParsedRoundDate | null,
  todayArtUtcMs: number | null
): number | null {
  if (!parsed || todayArtUtcMs === null) return null;
  return Math.round((parsed.utcMidnightMs - todayArtUtcMs) / 86400000);
}

function getStatusPill(
  parsed: ParsedRoundDate | null,
  diffDays: number | null
): { label: string; className: string } {
  if (!parsed) {
    return {
      label: 'A confirmar',
      className: 'border-white/15 bg-white/5 text-slate-300',
    };
  }
  if (diffDays === null) {
    return {
      label: 'Programada',
      className: 'border-[#438FCB]/30 bg-[#438FCB]/15 text-[#7cc4fa]',
    };
  }
  if (diffDays > 1) {
    return {
      label: `En ${diffDays} días`,
      className: 'border-[#438FCB]/35 bg-[#438FCB]/15 text-[#7cc4fa]',
    };
  }
  if (diffDays === 1) {
    return {
      label: 'Mañana',
      className: 'border-[#38bdf8]/45 bg-[#38bdf8]/15 text-[#7dd3fc]',
    };
  }
  if (diffDays === 0) {
    return {
      label: 'Hoy en pista',
      className: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
    };
  }
  return {
    label: 'Disputada',
    className: 'border-white/10 bg-white/[0.04] text-slate-400',
  };
}

export function CalendarioClient() {
  const { data } = useLapsStore();
  const searchParams = useSearchParams();
  const [filter, setFilter] = useState<ClassFilter>('C1');
  const [todayArtUtcMs, setTodayArtUtcMs] = useState<number | null>(null);

  useEffect(() => {
    setTodayArtUtcMs(getTodayArtUtcMidnightMs());
  }, []);

  const urlClase = searchParams.get('clase');
  useEffect(() => {
    if (urlClase === 'C1' || urlClase === 'C2' || urlClase === 'Automobilista') {
      setFilter(urlClase);
    }
  }, [urlClase]);

  const allEvents = useMemo<CalendarEventItem[]>(() => {
    const publishedSeasons = (data.upcomingSeasons ?? []).filter(
      (item) => item.isPublished
    );

    const flat: CalendarEventItem[] = [];
    for (const season of publishedSeasons) {
      const timeLabel = extractTimeLabel(season.scheduleText);
      for (const round of season.rounds ?? []) {
        flat.push({
          id: `${season.id}-f${round.roundNumber}-${round.dateLabel}-${round.circuit}`,
          seasonId: season.id,
          seasonTitle: season.title,
          seasonCode: season.seasonCode,
          simulator: season.simulator,
          raceClass: season.raceClass,
          modName: season.modName,
          scheduleText: season.scheduleText,
          timeLabel,
          ctaHref: season.ctaHref || '/inscripcion',
          roundNumber: round.roundNumber,
          dateLabel: round.dateLabel,
          circuit: round.circuit,
          notes: round.notes,
          parsedDate: parseRoundDate(round.dateLabel),
        });
      }
    }

    flat.sort((a, b) => {
      if (a.parsedDate && b.parsedDate) {
        if (a.parsedDate.sortKey !== b.parsedDate.sortKey) {
          return a.parsedDate.sortKey - b.parsedDate.sortKey;
        }
        return a.roundNumber - b.roundNumber;
      }
      if (a.parsedDate && !b.parsedDate) return -1;
      if (!a.parsedDate && b.parsedDate) return 1;
      return a.roundNumber - b.roundNumber;
    });

    return flat;
  }, [data.upcomingSeasons]);

  const counts = useMemo<Record<ClassFilter, number>>(
    () => ({
      C1: allEvents.filter((ev) => ev.raceClass === 'C1').length,
      C2: allEvents.filter((ev) => ev.raceClass === 'C2').length,
      Automobilista: allEvents.filter((ev) => ev.raceClass === 'Automobilista')
        .length,
    }),
    [allEvents]
  );

  const filteredEvents = useMemo(
    () => allEvents.filter((ev) => ev.raceClass === filter),
    [allEvents, filter]
  );

  const { nextEvent, remainingEvents } = useMemo(() => {
    if (filteredEvents.length === 0) {
      return { nextEvent: null as CalendarEventItem | null, remainingEvents: [] as CalendarEventItem[] };
    }

    const nextIdx = filteredEvents.findIndex((ev) => {
      if (!ev.parsedDate) return false;
      if (todayArtUtcMs === null) return true;
      const diff = getDaysUntilArt(ev.parsedDate, todayArtUtcMs);
      return diff !== null && diff >= 0;
    });

    if (nextIdx === -1) {
      return { nextEvent: null, remainingEvents: filteredEvents };
    }

    const featured = filteredEvents[nextIdx];
    const rest = filteredEvents.filter((_, i) => i !== nextIdx);
    return { nextEvent: featured, remainingEvents: rest };
  }, [filteredEvents, todayArtUtcMs]);

  const nextParts = nextEvent?.parsedDate ? formatDatePartsEs(nextEvent.parsedDate) : null;
  const nextDiff = nextEvent ? getDaysUntilArt(nextEvent.parsedDate, todayArtUtcMs) : null;
  const nextKicker =
    nextDiff === 0 ? 'HOY' : nextDiff === 1 ? 'FALTA' : 'FALTAN';
  const nextCountdownValue =
    nextDiff === null
      ? 'PRÓXIMA'
      : nextDiff === 0
        ? 'EN PISTA'
        : nextDiff === 1
          ? '1 DÍA'
          : `${nextDiff} DÍAS`;

  return (
    <div className="relative overflow-x-clip">
      {/* Fondo ambiental L.A.P.S. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[540px]"
        style={{
          background:
            'radial-gradient(ellipse 75% 60% at 50% 0%, rgba(29, 78, 216, 0.16) 0%, rgba(67, 143, 203, 0.08) 42%, rgba(9, 12, 18, 0) 80%)',
        }}
      />

      <PageTransition className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* Cabecera */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="border-l-4 border-[#438FCB] pl-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
              Temporada {data.siteContent.currentSeason} · Fechas Oficiales
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#F2F2F2] sm:text-4xl">
              Calendario de Competencias
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
              Elegí tu categoría para ver la próxima carrera y todas las fechas confirmadas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/live-timing"
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-[#111622] px-4 py-2.5 text-xs font-semibold text-[#F2F2F2] transition-colors hover:border-[#438FCB]/50 hover:bg-[#172033] sm:text-sm"
            >
              <span>Ver Live Timing</span>
            </Link>
            <Link
              href="/inscripcion"
              className="btn-shimmer inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0284c7] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5 hover:brightness-110 sm:text-sm"
            >
              <span>Inscribirme ahora</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Selector de clases (solo Clase 1, Clase 2, AMS) */}
        <div className="mt-8 flex justify-center sm:justify-start">
          <div
            role="tablist"
            aria-label="Filtrar calendario por clase"
            className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#0d121d] p-1.5"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(opt.value)}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all sm:px-5 sm:text-sm',
                    active
                      ? 'bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0284c7] text-white shadow-[0_8px_22px_-8px_rgba(2,132,199,0.65)]'
                      : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                  )}
                >
                  <span>{opt.label}</span>
                  <span
                    className={cn(
                      'rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums',
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white/[0.08] text-slate-300'
                    )}
                  >
                    {counts[opt.value]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Contenido principal */}
        <div className="mt-7 space-y-6">
          {filteredEvents.length === 0 ? (
            <div className="rounded-3xl border border-white/10 bg-[#0e1420] px-6 py-14 text-center shadow-lg">
              <Calendar className="mx-auto h-9 w-9 text-[#38bdf8]" aria-hidden="true" />
              <p className="mt-3 text-base font-bold text-[#F2F2F2] sm:text-lg">
                No hay fechas publicadas para {CLASS_LABEL_MAP[filter]}
              </p>
              <p className="mt-1.5 text-xs text-slate-400 sm:text-sm">
                Cuando la administración publique nuevas fechas aparecerán aquí automáticamente.
              </p>
            </div>
          ) : (
            <>
              {/* Tarjeta destacada: Próxima Fecha */}
              {nextEvent && (
                <article className="relative overflow-hidden rounded-3xl border border-[#38bdf8]/40 bg-gradient-to-br from-[#0e1729] via-[#10192b] to-[#0a101d] shadow-[0_22px_50px_-18px_rgba(0,0,0,0.75)]">
                  <div
                    aria-hidden="true"
                    className="h-1.5 w-full bg-gradient-to-r from-[#1d4ed8] via-[#438FCB] to-[#38bdf8]"
                  />

                  {/* Marca de agua numérica */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-6 right-4 select-none text-[96px] font-extrabold leading-none tracking-tight text-white/[0.04] sm:right-60 sm:text-[130px]"
                  >
                    {String(nextEvent.roundNumber).padStart(2, '0')}
                  </span>

                  <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-full bg-[#38bdf8] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#050608]">
                          Próxima carrera
                        </span>
                        <span className="inline-flex items-center rounded-full bg-[#1d4ed8] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                          Fecha {nextEvent.roundNumber}
                        </span>
                        <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-200">
                          {CLASS_LABEL_MAP[nextEvent.raceClass]}
                          {nextEvent.seasonCode ? ` · ${nextEvent.seasonCode}` : ''}
                        </span>
                        {nextEvent.notes && (
                          <span className="inline-flex items-center rounded-full border border-[#38bdf8]/45 bg-[#38bdf8]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#7dd3fc]">
                            {nextEvent.notes}
                          </span>
                        )}
                      </div>

                      <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-[#F2F2F2] sm:text-3xl">
                        {nextEvent.circuit}
                      </h2>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-200 sm:text-sm">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
                          <span>{nextParts ? nextParts.fullDate : nextEvent.dateLabel}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
                          <span className="tabular-nums">{nextEvent.timeLabel}</span>
                        </span>
                      </div>

                      <p className="text-xs text-slate-400 sm:text-sm">
                        {nextEvent.seasonTitle} · {nextEvent.simulator}
                        {nextEvent.modName ? ` · ${nextEvent.modName}` : ''}
                      </p>
                    </div>

                    {/* Panel de cuenta regresiva */}
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#38bdf8]/35 bg-[#090d16]/85 p-5 text-center sm:min-w-[230px]">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {nextKicker}
                      </span>
                      <span className="mt-1 text-2xl font-extrabold leading-none tracking-tight tabular-nums text-[#38bdf8] sm:text-3xl">
                        {nextCountdownValue}
                      </span>
                      <Link
                        href={nextEvent.ctaHref}
                        className="btn-shimmer mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0284c7] px-4 py-2.5 text-xs font-bold text-white transition-transform hover:-translate-y-0.5 hover:brightness-110 sm:text-sm"
                      >
                        <span>Inscribirme</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              )}

              {/* Grilla de 2 columnas con el resto de las fechas */}
              {remainingEvents.length > 0 && (
                <div>
                  {nextEvent && (
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-300">
                      Resto del calendario · {CLASS_LABEL_MAP[filter]}
                    </h3>
                  )}
                  <div className="grid gap-4 md:grid-cols-2">
                    {remainingEvents.map((ev) => {
                      const parts = ev.parsedDate ? formatDatePartsEs(ev.parsedDate) : null;
                      const diffDays = getDaysUntilArt(ev.parsedDate, todayArtUtcMs);
                      const status = getStatusPill(ev.parsedDate, diffDays);

                      return (
                        <article
                          key={ev.id}
                          className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#101624] shadow-[0_14px_34px_-16px_rgba(0,0,0,0.65)] transition-all hover:-translate-y-0.5 hover:border-[#438FCB]/50"
                        >
                          <div
                            aria-hidden="true"
                            className={cn(
                              'h-1 w-full',
                              ev.notes
                                ? 'bg-gradient-to-r from-[#38bdf8] via-[#7dd3fc] to-[#38bdf8]'
                                : 'bg-gradient-to-r from-[#438FCB] to-[#38bdf8]'
                            )}
                          />

                          <div className="flex flex-1 flex-col p-5 sm:p-6">
                            {/* Fila superior: Fecha + Estado */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <span className="rounded-lg bg-[#1d4ed8] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                                  Fecha {ev.roundNumber}
                                </span>
                                <span className="text-xs font-semibold uppercase tracking-wide text-slate-300">
                                  {parts ? parts.compactDate : ev.dateLabel}
                                </span>
                              </div>
                              <span
                                className={cn(
                                  'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                                  status.className
                                )}
                              >
                                {status.label}
                              </span>
                            </div>

                            {/* Circuito */}
                            <h4 className="mt-3 flex items-start gap-2 text-lg font-bold leading-snug tracking-tight text-[#F2F2F2] sm:text-xl">
                              <MapPin
                                className="mt-0.5 h-4 w-4 shrink-0 text-[#38bdf8]"
                                aria-hidden="true"
                              />
                              <span>{ev.circuit}</span>
                            </h4>

                            {/* Horario y categoría */}
                            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-300 sm:text-sm">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                                <Clock className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
                                <span className="tabular-nums">{ev.timeLabel}</span>
                              </span>
                              <span aria-hidden="true" className="text-slate-600">
                                ·
                              </span>
                              <span>{ev.simulator}</span>
                            </div>

                            {ev.notes && (
                              <div className="mt-3">
                                <span className="inline-flex items-center rounded-full border border-[#38bdf8]/40 bg-[#38bdf8]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#7dd3fc]">
                                  {ev.notes}
                                </span>
                              </div>
                            )}

                            {/* Pie de card */}
                            <div className="mt-auto pt-4">
                              <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3.5">
                                <span className="truncate text-xs font-medium text-slate-400">
                                  {ev.seasonTitle}
                                  {ev.seasonCode ? ` · ${ev.seasonCode}` : ''}
                                </span>
                                <Link
                                  href={ev.ctaHref}
                                  className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#7cc4fa] transition-colors hover:text-white"
                                >
                                  <span>Inscribirme</span>
                                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </Link>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </PageTransition>
    </div>
  );
}
