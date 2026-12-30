'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ImageIcon, X } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { cn } from '@/lib/utils';
import type { Championship, RaceClass } from '@/types/laps';

interface ClassCardConfig {
  value: RaceClass;
  label: string;
}

const CLASSES: ClassCardConfig[] = [
  { value: 'C1', label: 'Clase 1' },
  { value: 'C2', label: 'Clase 2' },
  { value: 'Automobilista', label: 'AMS' },
];

function sortChampionshipsNewest(list: Championship[]): Championship[] {
  return [...list].sort((a, b) => {
    const numA = parseInt(a.seasonCode.replace(/\D/g, ''), 10) || 0;
    const numB = parseInt(b.seasonCode.replace(/\D/g, ''), 10) || 0;
    if (numB !== numA) return numB - numA;
    const timeA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const timeB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    return timeB - timeA;
  });
}

function getLatestPublishedRound(champ?: Championship | null): 1 | 2 | 3 | 4 | null {
  if (!champ?.roundTables) return null;
  for (let r = 4; r >= 1; r -= 1) {
    if (champ.roundTables[r as 1 | 2 | 3 | 4]?.isPublished) {
      return r as 1 | 2 | 3 | 4;
    }
  }
  return null;
}

export function HomeChampionshipsSnapshot() {
  const { data } = useLapsStore();
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const [zoomImage, setZoomImage] = useState<{ url: string; alt: string } | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);

  const handleTrackScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const centerX = track.scrollLeft + track.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Number.POSITIVE_INFINITY;
    slideRefs.current.forEach((el, idx) => {
      if (!el) return;
      const elCenter = el.offsetLeft + el.offsetWidth / 2;
      const dist = Math.abs(elCenter - centerX);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });
    setActiveSlide(closestIdx);
  }, []);

  const scrollToSlide = (idx: number) => {
    const el = slideRefs.current[idx];
    if (!el || !trackRef.current) return;
    const targetLeft =
      el.offsetLeft - (trackRef.current.clientWidth - el.offsetWidth) / 2;
    trackRef.current.scrollTo({ left: targetLeft, behavior: 'smooth' });
    setActiveSlide(idx);
  };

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

  return (
    <div>
      {/* Cabecera de sección */}
      <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="border-l-4 border-[#438FCB] pl-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#38bdf8] sm:text-xs">
            Campeonatos actualizados
          </p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#F2F2F2] sm:text-3xl">
            Posiciones de cada clase
          </h2>
          <p className="mt-1 text-xs font-medium text-slate-400 sm:text-sm">
            Última tabla publicada en Clase 1, Clase 2 y Automobilista.
          </p>
        </div>

        <Link
          href="/campeonatos"
          className="inline-flex w-fit items-center justify-center rounded-2xl border border-white/15 bg-[#111622] px-4 py-2 text-xs font-bold text-[#F2F2F2] shadow-sm transition-colors hover:border-[#438FCB]/50 hover:bg-[#161e2e] sm:text-sm"
        >
          Ver campeonatos
        </Link>
      </div>

      {/* Móvil: carrusel deslizable con snap · Desktop: 3 columnas limpias lado a lado */}
      <div
        ref={trackRef}
        onScroll={handleTrackScroll}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 scroll-smooth lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-8 lg:overflow-visible lg:px-0 lg:pb-0"
      >
        {CLASSES.map((cls, slideIdx) => {
          const published = sortChampionshipsNewest(
            data.championships.filter(
              (c) => c.raceClass === cls.value && c.isPublished === true
            )
          );
          const withRound = published.find((c) => getLatestPublishedRound(c) !== null);
          const activeChamp = withRound ?? published[0] ?? null;
          const latestRound = activeChamp ? getLatestPublishedRound(activeChamp) : null;
          const roundTable =
            activeChamp && latestRound !== null
              ? activeChamp.roundTables?.[latestRound]
              : undefined;

          const imageSrc = roundTable?.imageUrl?.trim() || '';
          const hasImage = Boolean(imageSrc) && !failedSrcs[imageSrc];
          const manualStandings = roundTable?.manualStandings ?? [];
          const topTen = manualStandings.slice(0, 10);
          const displayMode = roundTable?.displayMode ?? 'image';

          const showImage =
            Boolean(roundTable) &&
            (displayMode === 'image' || displayMode === 'both') &&
            hasImage;

          const showManualTable =
            Boolean(roundTable) &&
            (displayMode === 'manual' ||
              displayMode === 'both' ||
              (!hasImage && manualStandings.length > 0)) &&
            topTen.length > 0;

          const titleLabel = activeChamp
            ? `${cls.label} · ${activeChamp.seasonCode} · Fecha ${latestRound}`
            : cls.label;

          return (
            <div
              key={cls.value}
              ref={(el) => {
                slideRefs.current[slideIdx] = el;
              }}
              className="flex w-[86vw] max-w-[360px] shrink-0 snap-center flex-col gap-3 lg:w-auto lg:max-w-none lg:shrink"
            >
              {/* Título limpio arriba de cada campeonato */}
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h3 className="text-base font-extrabold tracking-tight text-[#F2F2F2] sm:text-lg">
                  {cls.label}
                </h3>
                {activeChamp && (
                  <span className="rounded-full border border-[#438FCB]/30 bg-[#438FCB]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#7cc4fa]">
                    {activeChamp.seasonCode}
                    {latestRound !== null ? ` · F${latestRound}` : ''}
                  </span>
                )}
              </div>

              {/* Imagen suelta con efecto hover (click para ampliar) */}
              {showImage && (
                <motion.button
                  type="button"
                  whileHover={{ y: -6, scale: 1.015 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  onClick={() =>
                    setZoomImage({
                      url: imageSrc,
                      alt: `Tabla ${titleLabel}`,
                    })
                  }
                  aria-label={`Ampliar tabla de ${titleLabel}`}
                  className="block w-full cursor-zoom-in overflow-hidden rounded-2xl bg-[#0d111a] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.7)] ring-1 ring-white/10 transition-all duration-200 hover:ring-[#438FCB]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#438FCB]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageSrc}
                    alt={`Tabla de campeonato ${titleLabel}`}
                    onError={() =>
                      setFailedSrcs((prev) => ({
                        ...prev,
                        [imageSrc]: true,
                      }))
                    }
                    className="block h-auto w-full object-contain"
                  />
                </motion.button>
              )}

              {/* Tabla Top 10 suelta con efecto hover */}
              {showManualTable && (
                <motion.div
                  whileHover={{ y: -6, scale: 1.012 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-[#111622] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.65)] transition-shadow duration-200 hover:shadow-[0_24px_48px_-14px_rgba(0,0,0,0.85)]"
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#0c2348] bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[10px] font-bold uppercase tracking-wider text-white">
                        <tr>
                          <th className="px-2.5 py-2.5">Pos</th>
                          <th className="px-2.5 py-2.5">Piloto</th>
                          <th className="px-2 py-2.5 text-center">V</th>
                          <th className="px-2.5 py-2.5 text-right">PTS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {topTen.map((row, idx) => {
                          const pos = idx + 1;
                          return (
                            <tr
                              key={row.id}
                              className="border-t border-white/[0.07] odd:bg-[#111622] even:bg-[#151b28]"
                            >
                              <td className="px-2.5 py-2 font-extrabold tabular-nums">
                                <span
                                  className={`inline-flex h-5 w-5 items-center justify-center rounded text-[11px] ${
                                    pos === 1
                                      ? 'bg-amber-400 text-slate-950'
                                      : pos === 2
                                        ? 'bg-slate-300 text-slate-900'
                                        : pos === 3
                                          ? 'bg-orange-300/80 text-slate-950'
                                          : 'text-slate-300'
                                  }`}
                                >
                                  {pos}
                                </span>
                              </td>
                              <td className="px-2.5 py-2">
                                <span className="block truncate font-bold text-[#F2F2F2]">
                                  {row.pilotName}
                                </span>
                                <span className="block truncate text-[10px] text-slate-400">
                                  {row.carModel}
                                  {row.carNumber ? ` #${row.carNumber}` : ''}
                                </span>
                              </td>
                              <td className="px-2 py-2 text-center tabular-nums text-slate-300">
                                {row.wins}
                              </td>
                              <td className="px-2.5 py-2 text-right font-extrabold tabular-nums text-[#38bdf8]">
                                {row.points}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}

              {/* Estado vacío si todavía no se publicó */}
              {!showImage && !showManualTable && (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#111622] px-4 py-12 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#161c2a] text-slate-400">
                    <ImageIcon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="mt-2.5 text-xs font-bold text-slate-300">
                    Sin tabla publicada todavía
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Indicadores / acceso rápido solo en móvil */}
      <div className="mt-3 flex flex-col items-center gap-2 lg:hidden">
        <div className="flex items-center gap-1.5">
          {CLASSES.map((cls, idx) => {
            const active = activeSlide === idx;
            return (
              <button
                key={cls.value}
                type="button"
                onClick={() => scrollToSlide(idx)}
                className={cn(
                  'rounded-full px-3 py-1 text-[11px] font-bold transition-colors',
                  active
                    ? 'bg-[#438FCB] text-white shadow-sm'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15'
                )}
              >
                {cls.label}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-medium text-slate-400">
          Deslizá para ver las 3 clases
        </span>
      </div>

      {/* Lightbox a pantalla completa para ampliar cualquier imagen */}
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
            aria-label={zoomImage.alt}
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
    </div>
  );
}
