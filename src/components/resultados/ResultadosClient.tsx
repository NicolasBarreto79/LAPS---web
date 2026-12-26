'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ImageIcon, X } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { PageTransition } from '@/components/motion/PageTransition';
import {
  LEAGUE_CONFIG,
  RACE_CLASS_LABELS,
  RESULT_CATEGORY_LABELS,
  SESSION_TYPE_LABELS,
} from '@/config/league';
import { formatDateNumericAr } from '@/lib/utils';
import type { RaceClass, ResultCategory, ResultRound } from '@/types/laps';

interface ResultTabConfig {
  value: ResultCategory;
  label: string;
  hasClassSplit: boolean;
}

const RESULT_TABS: ResultTabConfig[] = [
  { value: 'general', label: 'General', hasClassSplit: true },
  { value: 'roc_league', label: 'ROC League', hasClassSplit: true },
  { value: 'silver_league', label: 'Silver League', hasClassSplit: true },
  { value: 'copa_laps', label: 'Copa LAPS', hasClassSplit: false },
];

const CLASS_TABS: { value: RaceClass; label: string }[] = [
  { value: 'C1', label: 'Clase 1' },
  { value: 'C2', label: 'Clase 2' },
  { value: 'Automobilista', label: 'AMS' },
];

const ROUNDS: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];

function formatFullRaceDay(dateStr: string): string {
  const trimmed = dateStr.trim();
  if (!trimmed) return 'Fecha a confirmar';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const date = isoMatch
    ? new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]))
    : new Date(trimmed);
  if (Number.isNaN(date.getTime())) return trimmed;
  const formatted = new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function matchesScope(
  round: ResultRound,
  category: ResultCategory,
  raceClass: RaceClass
): boolean {
  if (round.category !== category) return false;
  if (category === 'copa_laps') return true;
  return round.raceClass === raceClass;
}

export function ResultadosClient() {
  const { data, isHydrated } = useLapsStore();

  const publishedRounds = useMemo(
    () =>
      [...data.resultRounds]
        .filter((r) => r.isPublished)
        .sort((a, b) => {
          const timeDiff =
            new Date(b.publishedAt ?? b.createdAt).getTime() -
            new Date(a.publishedAt ?? a.createdAt).getTime();
          if (timeDiff !== 0) return timeDiff;
          return b.roundNumber - a.roundNumber;
        }),
    [data.resultRounds]
  );

  const newestRound = publishedRounds[0] ?? null;

  const [selectedCategory, setSelectedCategory] = useState<ResultCategory>(
    () => newestRound?.category ?? 'general'
  );
  const [selectedClass, setSelectedClass] = useState<RaceClass>(
    () => newestRound?.raceClass ?? 'C2'
  );
  const [selectedSeason, setSelectedSeason] = useState<string>(
    () => newestRound?.seasonCode ?? LEAGUE_CONFIG.currentSeason
  );
  const [selectedRound, setSelectedRound] = useState<1 | 2 | 3 | 4>(
    () => newestRound?.roundNumber ?? 4
  );
  const [selectedSessionFilter, setSelectedSessionFilter] = useState<string>('all');
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const [zoomImage, setZoomImage] = useState<{ url: string; alt: string } | null>(null);
  const [zoomed, setZoomed] = useState(false);

  const hasUserNavigatedRef = useRef(false);
  const lastSyncedNewestIdRef = useRef<string | null>(newestRound?.id ?? null);

  // Siempre iniciar en la ultima fecha publicada cargada (incluso tras hidratar localStorage)
  useEffect(() => {
    if (!isHydrated || !newestRound) return;
    if (
      !hasUserNavigatedRef.current ||
      (lastSyncedNewestIdRef.current !== newestRound.id && !hasUserNavigatedRef.current)
    ) {
      setSelectedCategory(newestRound.category);
      setSelectedClass(newestRound.raceClass);
      setSelectedSeason(newestRound.seasonCode);
      setSelectedRound(newestRound.roundNumber);
      setSelectedSessionFilter('all');
      lastSyncedNewestIdRef.current = newestRound.id;
    }
  }, [isHydrated, newestRound]);

  const activeCategoryTab =
    RESULT_TABS.find((tab) => tab.value === selectedCategory) ?? RESULT_TABS[0];
  const activeClassTab =
    CLASS_TABS.find((tab) => tab.value === selectedClass) ?? CLASS_TABS[1];

  const scopedRounds = useMemo(
    () =>
      publishedRounds.filter((r) =>
        matchesScope(r, selectedCategory, selectedClass)
      ),
    [publishedRounds, selectedCategory, selectedClass]
  );

  // Temporadas disponibles (mas reciente primero)
  const availableSeasons = useMemo(() => {
    const set = new Set<string>([
      ...scopedRounds.map((r) => r.seasonCode),
      ...publishedRounds.map((r) => r.seasonCode),
      LEAGUE_CONFIG.currentSeason,
    ]);
    return Array.from(set).sort((a, b) => b.localeCompare(a, 'es', { numeric: true }));
  }, [scopedRounds, publishedRounds]);

  const seasonRounds = useMemo(
    () => scopedRounds.filter((r) => r.seasonCode === selectedSeason),
    [scopedRounds, selectedSeason]
  );

  const roundsWithData = useMemo(() => {
    const set = new Set<number>();
    seasonRounds.forEach((r) => set.add(r.roundNumber));
    return set;
  }, [seasonRounds]);

  const latestInScope = scopedRounds[0] ?? null;

  const activeRound = useMemo(
    () => seasonRounds.find((r) => r.roundNumber === selectedRound) ?? null,
    [seasonRounds, selectedRound]
  );

  const roundSessions = useMemo(
    () => activeRound?.sessions ?? [],
    [activeRound]
  );

  const visibleSessions = useMemo(() => {
    if (selectedSessionFilter === 'all') return roundSessions;
    return roundSessions.filter((s) => s.id === selectedSessionFilter);
  }, [roundSessions, selectedSessionFilter]);

  const hasSanctions = Boolean(
    activeRound &&
      ((Boolean(activeRound.sanctionsImageUrl?.trim()) &&
        !failedSrcs[activeRound.sanctionsImageUrl!.trim()]) ||
        Boolean(activeRound.sanctionsText?.trim()))
  );

  const selectLatestForScope = (cat: ResultCategory, cls: RaceClass) => {
    const match = publishedRounds.find((r) => matchesScope(r, cat, cls));
    setSelectedCategory(cat);
    setSelectedClass(cls);
    setSelectedSessionFilter('all');
    setZoomImage(null);
    setZoomed(false);
    if (match) {
      setSelectedSeason(match.seasonCode);
      setSelectedRound(match.roundNumber);
    } else {
      setSelectedSeason(LEAGUE_CONFIG.currentSeason);
      setSelectedRound(4);
    }
  };

  const handleCategoryChange = (cat: ResultCategory) => {
    hasUserNavigatedRef.current = true;
    selectLatestForScope(cat, selectedClass);
  };

  const handleClassChange = (cls: RaceClass) => {
    hasUserNavigatedRef.current = true;
    selectLatestForScope(selectedCategory, cls);
  };

  const handleSeasonChange = (season: string) => {
    hasUserNavigatedRef.current = true;
    setSelectedSeason(season);
    setSelectedSessionFilter('all');
    setZoomImage(null);
    setZoomed(false);
    const latestInSeason = scopedRounds.find((r) => r.seasonCode === season);
    setSelectedRound(latestInSeason?.roundNumber ?? 4);
  };

  const handleRoundChange = (round: 1 | 2 | 3 | 4) => {
    hasUserNavigatedRef.current = true;
    setSelectedRound(round);
    setSelectedSessionFilter('all');
    setZoomImage(null);
    setZoomed(false);
  };

  const headingTitle = activeCategoryTab.hasClassSplit
    ? `Resultados / ${activeCategoryTab.label} — ${activeClassTab.label}`
    : `Resultados / ${activeCategoryTab.label}`;

  const primaryDate = activeRound?.raceDate ?? '';
  const isViewingNewestOverall =
    Boolean(newestRound) && activeRound?.id === newestRound?.id;

  useEffect(() => {
    if (!zoomImage) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomImage(null);
        setZoomed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [zoomImage]);

  const allImageOnly =
    visibleSessions.length > 1 &&
    visibleSessions.every(
      (s) =>
        s.manualResults.length === 0 &&
        s.images.filter((img) => Boolean(img.url) && !failedSrcs[img.url]).length <= 1
    );

  return (
    <PageTransition className="min-h-[calc(100vh-72px)] w-full bg-[#090c12] text-[#F2F2F2] sm:min-h-[calc(100vh-84px)]">
      {/* Cabecera oscura: Logo grande de L.A.P.S. a la izquierda + Selectores al costado */}
      <header className="mx-auto max-w-6xl px-4 pb-5 pt-5 sm:px-6 sm:pb-8 sm:pt-10 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-5 lg:flex-row lg:items-center lg:gap-6">
          <div className="flex items-center justify-center lg:justify-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/laps-logo.png"
              alt="L.A.P.S. - Liga Argentina de Pilotos de Simuladores"
              className="h-16 w-auto select-none object-contain sm:h-28 md:h-32"
              decoding="async"
            />
          </div>

          <div className="flex w-full flex-col items-center gap-3 sm:w-auto lg:items-end">
            {/* Selector 1: Los 4 tipos de campeonato */}
            <div
              role="tablist"
              aria-label="Seleccionar tipo de campeonato"
              className="grid w-full grid-cols-2 items-center gap-1.5 rounded-2xl border border-white/10 bg-[#111622] p-1.5 shadow-sm sm:inline-flex sm:w-auto"
            >
              {RESULT_TABS.map((tab) => {
                const isActive = tab.value === selectedCategory;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleCategoryChange(tab.value)}
                    className={`relative rounded-xl px-3 py-2 text-center text-xs font-bold tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#438FCB]/60 sm:px-5 sm:text-sm ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="resultados-light-category-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] shadow-sm"
                      />
                    )}
                    <span className="relative z-10 whitespace-nowrap">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Selector 2: Clase 1, Clase 2 y AMS (excepto Copa LAPS donde corren juntos) */}
            {activeCategoryTab.hasClassSplit ? (
              <div
                role="tablist"
                aria-label="Seleccionar clase"
                className="grid w-full grid-cols-3 items-center gap-1 rounded-xl border border-white/10 bg-[#111622] p-1 shadow-sm sm:inline-flex sm:w-auto"
              >
                {CLASS_TABS.map((cls) => {
                  const isActive = cls.value === selectedClass;
                  return (
                    <button
                      key={cls.value}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleClassChange(cls.value)}
                      className={`relative whitespace-nowrap rounded-lg px-2 py-2 text-center text-xs font-bold tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#438FCB]/60 sm:px-4 sm:py-1.5 ${
                        isActive
                          ? 'text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="resultados-light-class-pill"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                          className="absolute inset-0 rounded-lg bg-[#1d4ed8]"
                        />
                      )}
                      <span className="relative z-10">{cls.label}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="inline-flex items-center rounded-full border border-[#438FCB]/30 bg-[#438FCB]/15 px-3.5 py-1.5 text-center text-[11px] font-bold text-[#7cc4fa] sm:text-xs">
                <span>Top 12 rankeados de C1 y C2 · Fecha única juntos</span>
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Línea horizontal motorsport debajo del encabezado */}
      <div
        className="h-[3px] w-full bg-gradient-to-r from-[#0c1f3f] via-[#1d4ed8] to-[#00b8e6]"
        aria-hidden="true"
      />

      {/* Área principal de fecha y sesiones */}
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-12 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold leading-tight tracking-tight text-[#F2F2F2] sm:text-3xl">
              {headingTitle}
            </h1>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-[#438FCB]/30 bg-[#438FCB]/15 px-3 py-1 text-xs font-bold text-[#7cc4fa]">
                Temporada {selectedSeason} · Fecha {selectedRound} de{' '}
                {LEAGUE_CONFIG.totalSeasonRounds}
              </span>

              {primaryDate && (
                <span className="inline-flex items-center rounded-full border border-white/10 bg-[#111622] px-3 py-1 text-xs font-semibold text-slate-300">
                  {formatFullRaceDay(primaryDate)}
                </span>
              )}

              {activeRound?.circuit && (
                <span className="inline-flex items-center rounded-full border border-white/10 bg-[#111622] px-3 py-1 text-xs font-semibold text-slate-300">
                  {activeRound.circuit}
                </span>
              )}

              {isViewingNewestOverall && (
                <span className="inline-flex items-center rounded-full border border-emerald-400/25 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                  Última cargada
                </span>
              )}
            </div>
          </div>

          {/* Botón rápido para volver a la última fecha publicada si está viendo otra */}
          {newestRound && !isViewingNewestOverall && (
            <button
              type="button"
              onClick={() => {
                hasUserNavigatedRef.current = false;
                setSelectedCategory(newestRound.category);
                setSelectedClass(newestRound.raceClass);
                setSelectedSeason(newestRound.seasonCode);
                setSelectedRound(newestRound.roundNumber);
                setSelectedSessionFilter('all');
                setZoomImage(null);
                setZoomed(false);
              }}
              className="rounded-xl border border-white/15 bg-[#111622] px-3.5 py-2 text-xs font-bold text-[#7cc4fa] transition-colors hover:border-[#438FCB]/50 hover:bg-[#161e2e]"
            >
              Ver última cargada ({newestRound.seasonCode} · F{newestRound.roundNumber})
            </button>
          )}
        </div>

        {/* Barra de navegación por Temporada y Fecha (1 a 4) */}
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#111622] p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <div className="flex items-center gap-2.5">
            <label
              htmlFor="resultados-season-selector"
              className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-400"
            >
              Temporada
            </label>
            <select
              id="resultados-season-selector"
              value={selectedSeason}
              onChange={(e) => handleSeasonChange(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#161c2a] px-3 py-2 text-base font-bold text-[#F2F2F2] shadow-sm focus:border-[#438FCB] focus:outline-none focus:ring-2 focus:ring-[#438FCB]/30 sm:w-auto sm:text-sm"
            >
              {availableSeasons.map((season) => (
                <option key={season} value={season}>
                  {season}
                </option>
              ))}
            </select>
          </div>

          <div
            role="tablist"
            aria-label="Seleccionar fecha de la temporada"
            className="grid w-full grid-cols-4 gap-1.5 sm:inline-flex sm:w-auto"
          >
            {ROUNDS.map((num) => {
              const active = selectedRound === num;
              const hasPublished = roundsWithData.has(num);
              const isLatestRoundInScope =
                latestInScope?.seasonCode === selectedSeason &&
                latestInScope?.roundNumber === num;
              return (
                <button
                  key={num}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleRoundChange(num)}
                  className={`relative flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition-colors sm:px-4 ${
                    active
                      ? 'bg-[#1d4ed8] text-white shadow-sm'
                      : hasPublished
                        ? 'border border-white/10 bg-[#161c2a] text-slate-200 hover:bg-white/10'
                        : 'bg-white/[0.04] text-slate-500 hover:bg-white/[0.08] hover:text-slate-300'
                  }`}
                >
                  <span>Fecha {num}</span>
                  {hasPublished && !active && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                    />
                  )}
                  {isLatestRoundInScope && active && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Filtro rápido por sesión cuando hay más de una en la misma fecha */}
        {roundSessions.length > 1 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Sesiones:
            </span>
            <button
              type="button"
              onClick={() => setSelectedSessionFilter('all')}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                selectedSessionFilter === 'all'
                  ? 'bg-[#1d4ed8] text-white'
                  : 'border border-white/10 bg-[#111622] text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              Todas ({roundSessions.length})
            </button>
            {roundSessions.map((sess) => (
              <button
                key={sess.id}
                type="button"
                onClick={() => setSelectedSessionFilter(sess.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                  selectedSessionFilter === sess.id
                    ? 'bg-[#1d4ed8] text-white'
                    : 'border border-white/10 bg-[#111622] text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {SESSION_TYPE_LABELS[sess.sessionType]}
              </button>
            ))}
          </div>
        )}

        {/* Separador diagonal oscuro */}
        <svg
          viewBox="0 0 1200 18"
          preserveAspectRatio="none"
          className="mt-4 h-[18px] w-full"
          aria-hidden="true"
        >
          <path
            d="M0 4 H44 L56 16 H68 L80 4 H1200 V9 H82 L68 18 H54 L40 9 H0 Z"
            fill="#1e293b"
          />
        </svg>

        {/* Listado dinámico de sesiones dentro de la fecha */}
        <div className="mt-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${selectedCategory}-${selectedClass}-${selectedSeason}-${selectedRound}-${selectedSessionFilter}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeRound && visibleSessions.length > 0 ? (
                <div
                  className={
                    allImageOnly
                      ? 'grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-2'
                      : 'space-y-8'
                  }
                >
                  {visibleSessions.map((session) => {
                    const validImages = session.images.filter(
                      (img) => Boolean(img.url) && !failedSrcs[img.url]
                    );
                    const hasManual = session.manualResults.length > 0;
                    const sessionLabel = SESSION_TYPE_LABELS[session.sessionType];

                    return (
                      <article
                        key={session.id}
                        className="overflow-hidden rounded-2xl border border-white/10 bg-[#111622] shadow-[0_18px_44px_-18px_rgba(0,0,0,0.65)]"
                      >
                        {/* Cabecera de la sesión */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 border-l-4 border-l-[#438FCB] bg-[#161c2a] px-4 py-3.5">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-[#1d4ed8] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
                                {sessionLabel}
                              </span>
                              <span className="text-xs font-bold text-[#F2F2F2]">
                                {activeRound.seasonCode} · Fecha {activeRound.roundNumber}
                              </span>
                            </div>
                            <p className="mt-1 text-xs font-medium text-slate-400">
                              {RESULT_CATEGORY_LABELS[activeRound.category]}
                              {activeRound.category !== 'copa_laps'
                                ? ` · ${RACE_CLASS_LABELS[activeRound.raceClass]}`
                                : ' · C1 y C2'}
                              {' · '}
                              {formatDateNumericAr(activeRound.raceDate)}
                              {activeRound.circuit ? ` · ${activeRound.circuit}` : ''}
                            </p>
                          </div>

                          {validImages.length === 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setZoomImage({
                                  url: validImages[0].url,
                                  alt: `${headingTitle} · ${sessionLabel} — Fecha ${activeRound.roundNumber} (${formatDateNumericAr(activeRound.raceDate)})`,
                                })
                              }
                              className="inline-flex items-center rounded-lg border border-white/15 bg-[#111622] px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:border-[#438FCB]/50 hover:text-white"
                            >
                              Ampliar
                            </button>
                          )}
                        </div>

                        {/* Imágenes de la sesión */}
                        {validImages.length > 0 && (
                          <div
                            className={
                              validImages.length > 1
                                ? 'grid grid-cols-1 gap-4 p-4 lg:grid-cols-2'
                                : 'w-full'
                            }
                          >
                            {validImages.map((img, idx) => {
                              const altText = `${headingTitle} · ${sessionLabel}${img.label && img.label !== sessionLabel ? ` — ${img.label}` : ''} (${formatDateNumericAr(activeRound.raceDate)})`;
                              return (
                                <div
                                  key={`${img.url}-${idx}`}
                                  className={
                                    validImages.length > 1
                                      ? 'overflow-hidden rounded-lg border border-white/10'
                                      : ''
                                  }
                                >
                                  {validImages.length > 1 && (
                                    <div className="flex items-center justify-between border-b border-white/10 bg-[#161c2a] px-3 py-1.5">
                                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#38bdf8]">
                                        {img.label || `Imagen ${idx + 1}`}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setZoomImage({ url: img.url, alt: altText })
                                        }
                                        className="text-[11px] font-semibold text-[#7cc4fa] hover:underline"
                                      >
                                        Ampliar
                                      </button>
                                    </div>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setZoomImage({ url: img.url, alt: altText })
                                    }
                                    aria-label={`Ampliar ${altText}`}
                                    className="block w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={img.url}
                                      alt={altText}
                                      onError={() =>
                                        setFailedSrcs((prev) => ({
                                          ...prev,
                                          [img.url]: true,
                                        }))
                                      }
                                      className="block h-auto w-full object-contain"
                                    />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Tabla de resultados cargados a mano (opcional) */}
                        {hasManual && (
                          <div className={validImages.length > 0 ? 'border-t border-white/10' : ''}>
                            <div className="flex items-center justify-end bg-[#161c2a]/70 px-4 pt-2.5 text-[11px] text-slate-400 md:hidden">
                              Deslizá horizontalmente para ver la tabla completa
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full min-w-[560px] text-left text-xs sm:text-sm">
                                <thead className="bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[11px] font-bold uppercase tracking-wider text-white">
                                  <tr>
                                    <th className="px-3 py-3 sm:px-4">Pos</th>
                                    <th className="px-3 py-3 sm:px-4">Nº</th>
                                    <th className="px-3 py-3 sm:px-4">Piloto</th>
                                    <th className="px-3 py-3 sm:px-4">Auto</th>
                                    <th className="px-3 py-3 sm:px-4">Tiempo / Dif.</th>
                                    <th className="px-3 py-3 sm:px-4">Mejor v.</th>
                                    <th className="px-3 py-3 text-right sm:px-4">Pts</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {session.manualResults.map((row) => (
                                    <tr
                                      key={row.id}
                                      className="border-b border-white/[0.07] last:border-b-0 odd:bg-[#111622] even:bg-[#151b28]"
                                    >
                                      <td className="px-3 py-2.5 font-extrabold tabular-nums sm:px-4">
                                        <span
                                          className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs ${
                                            row.position === 1
                                              ? 'bg-amber-400 text-slate-950'
                                              : row.position === 2
                                                ? 'bg-slate-300 text-slate-900'
                                                : row.position === 3
                                                  ? 'bg-orange-300/80 text-slate-950'
                                                  : 'text-slate-300'
                                          }`}
                                        >
                                          {row.position}
                                        </span>
                                      </td>
                                      <td className="px-3 py-2.5 font-bold tabular-nums text-slate-400 sm:px-4">
                                        {row.carNumber ? `#${row.carNumber}` : '—'}
                                      </td>
                                      <td className="px-3 py-2.5 font-bold text-[#F2F2F2] sm:px-4">
                                        {row.pilotName}
                                        {row.isFastestLap && (
                                          <span className="ml-2 rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold text-purple-300">
                                            VR
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-3 py-2.5 text-slate-300 sm:px-4">
                                        {row.carModel}
                                      </td>
                                      <td className="px-3 py-2.5 tabular-nums text-slate-200 sm:px-4">
                                        {row.totalTimeOrGap}
                                      </td>
                                      <td className="px-3 py-2.5 tabular-nums text-slate-300 sm:px-4">
                                        {row.bestLap}
                                      </td>
                                      <td className="px-3 py-2.5 text-right font-extrabold tabular-nums text-[#E3CD08] sm:px-4">
                                        {row.points}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {/* Sesión creada sin contenido todavía */}
                        {validImages.length === 0 && !hasManual && (
                          <div className="px-4 py-10 text-center sm:px-6 sm:py-12">
                            <p className="text-sm font-bold text-[#F2F2F2]">
                              Sesión creada — resultados pendientes de carga
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              Podés subir imágenes o cargar posiciones a mano desde{' '}
                              <Link
                                href="/admin"
                                className="font-semibold text-[#38bdf8] underline-offset-2 hover:underline"
                              >
                                Admin
                              </Link>
                              .
                            </p>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-white/10 bg-[#111622] shadow-[0_18px_44px_-18px_rgba(0,0,0,0.65)]">
                  <div className="bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-white sm:px-5">
                    {headingTitle} · {selectedSeason} · Fecha {selectedRound}
                  </div>

                  <div className="bg-[#111622] px-4 py-10 text-center sm:px-6 sm:py-16">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#161c2a] text-slate-400">
                      <ImageIcon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-[#F2F2F2]">
                      {activeRound
                        ? 'Esta fecha fue publicada sin sesiones todavía'
                        : 'Todavía no hay resultados publicados para esta fecha'}
                    </h2>
                    <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                      Creá la fecha dentro de su temporada en el panel de administración,
                      agregá Final 1, Final 2, Sprint o Extra Larga y publicala.
                    </p>
                    <Link
                      href="/admin"
                      className="mt-6 inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5"
                    >
                      Gestionar en Admin
                    </Link>
                  </div>
                </div>
              )}

              {/* Sanciones publicadas en la fecha */}
              {activeRound && hasSanctions && (() => {
                const sUrl = activeRound.sanctionsImageUrl?.trim() || '';
                const hasSImg = Boolean(sUrl) && !failedSrcs[sUrl];
                const sText = activeRound.sanctionsText?.trim() || '';
                return (
                  <div className="mt-7 overflow-hidden rounded-xl border border-white/10 bg-[#111622] shadow-[0_18px_44px_-18px_rgba(0,0,0,0.65)] sm:mt-10">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-500/30 bg-gradient-to-r from-red-800 via-red-700 to-rose-700 px-4 py-3 text-white sm:px-5 sm:py-3.5">
                      <h2 className="text-xs font-extrabold uppercase tracking-wider sm:text-base">
                        Sanciones — {activeRound.seasonCode} · Fecha{' '}
                        {activeRound.roundNumber}
                      </h2>

                      {hasSImg && (
                        <button
                          type="button"
                          onClick={() =>
                            setZoomImage({
                              url: sUrl,
                              alt: `Sanciones ${activeRound.seasonCode} — Fecha ${activeRound.roundNumber}`,
                            })
                          }
                          className="inline-flex items-center rounded-lg bg-white/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/25"
                        >
                          Ampliar imagen
                        </button>
                      )}
                    </div>

                    {hasSImg && (
                      <div className="border-b border-white/10 bg-[#0d111a]">
                        <button
                          type="button"
                          onClick={() =>
                            setZoomImage({
                              url: sUrl,
                              alt: `Sanciones ${activeRound.seasonCode} — Fecha ${activeRound.roundNumber}`,
                            })
                          }
                          aria-label={`Ampliar imagen de sanciones de Fecha ${activeRound.roundNumber}`}
                          className="block w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={sUrl}
                            alt={`Sanciones ${activeRound.seasonCode} — Fecha ${activeRound.roundNumber}`}
                            onError={() =>
                              setFailedSrcs((prev) => ({
                                ...prev,
                                [sUrl]: true,
                              }))
                            }
                            className="mx-auto block max-h-[540px] w-full object-contain"
                          />
                        </button>
                      </div>
                    )}

                    {sText && (
                      <div className="bg-[#111622] px-4 py-5 sm:px-7 sm:py-7">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Comunicado oficial · Comisariato Deportivo
                        </p>
                        <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-200 sm:text-[15px]">
                          {sText}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Lightbox de zoom a pantalla completa */}
      <AnimatePresence>
        {zoomImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              setZoomImage(null);
              setZoomed(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-label={`Vista ampliada — ${zoomImage.alt}`}
            className="fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-2 bg-slate-950/75 px-3 py-3 backdrop-blur-md sm:px-5"
            >
              <span className="truncate text-xs font-bold text-white sm:text-sm">
                {zoomImage.alt}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomed((prev) => !prev)}
                  className="inline-flex h-9 items-center rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
                >
                  <span>{zoomed ? 'Ajustar' : 'Acercar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoomImage(null);
                    setZoomed(false);
                  }}
                  aria-label="Cerrar vista ampliada"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div
              className={`flex h-full w-full overflow-auto px-3 pb-4 pt-16 sm:p-6 sm:pt-20 ${
                zoomed ? 'items-start justify-start' : 'items-center justify-center'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={zoomImage.url}
                alt={zoomImage.alt}
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomed((prev) => !prev);
                }}
                className={
                  zoomed
                    ? 'w-[175vw] max-w-none cursor-zoom-out rounded-lg bg-white object-contain shadow-2xl sm:w-auto sm:max-w-none'
                    : 'max-h-[82dvh] w-auto max-w-full cursor-zoom-in rounded-lg bg-white object-contain shadow-2xl sm:max-h-[88vh]'
                }
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}
