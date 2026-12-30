'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ImageIcon, X } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { PageTransition } from '@/components/motion/PageTransition';
import type { Championship, RaceClass } from '@/types/laps';

interface ClassTabConfig {
  value: RaceClass;
  label: string;
  simulator: string;
  schedule: string;
}

const CLASS_TABS: ClassTabConfig[] = [
  { value: 'C1', label: 'Clase 1', simulator: 'rFactor', schedule: 'Lunes 22:00 hs' },
  { value: 'C2', label: 'Clase 2', simulator: 'rFactor', schedule: 'Martes 22:00 hs' },
  {
    value: 'Automobilista',
    label: 'AMS',
    simulator: 'Automobilista',
    schedule: 'Jueves 22:00 hs',
  },
];

const ROUNDS: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];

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

function getLatestPublishedRound(champ?: Championship | null): 1 | 2 | 3 | 4 {
  if (!champ?.roundTables) return 4;
  for (let r = 4; r >= 1; r -= 1) {
    if (champ.roundTables[r as 1 | 2 | 3 | 4]?.isPublished) {
      return r as 1 | 2 | 3 | 4;
    }
  }
  return 1;
}

export function CampeonatosClient() {
  const { data } = useLapsStore();
  const [selectedClass, setSelectedClass] = useState<RaceClass>('C1');
  const [selectedChampId, setSelectedChampId] = useState<string>('');
  const [selectedRound, setSelectedRound] = useState<1 | 2 | 3 | 4>(4);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const activeTab =
    CLASS_TABS.find((tab) => tab.value === selectedClass) ?? CLASS_TABS[0];

  // Mostrar TODAS las temporadas / campeonatos publicados de la clase elegida
  const publishedChamps = useMemo(
    () =>
      sortChampionshipsNewest(
        data.championships.filter(
          (c) => c.raceClass === selectedClass && c.isPublished === true
        )
      ),
    [data.championships, selectedClass]
  );

  // Asegurar que la temporada seleccionada pertenezca a la clase actual
  useEffect(() => {
    if (publishedChamps.length === 0) {
      setSelectedChampId('');
      setSelectedRound(1);
      return;
    }
    const stillValid = publishedChamps.some((c) => c.id === selectedChampId);
    if (!stillValid) {
      const first = publishedChamps[0];
      setSelectedChampId(first.id);
      setSelectedRound(getLatestPublishedRound(first));
    }
  }, [publishedChamps, selectedChampId]);

  const activeChamp =
    publishedChamps.find((c) => c.id === selectedChampId) ?? publishedChamps[0] ?? null;

  const roundTable = activeChamp?.roundTables?.[selectedRound];
  const isRoundPublished = roundTable?.isPublished === true;

  const imageSrc = isRoundPublished ? roundTable?.imageUrl?.trim() || '' : '';
  const hasImage = Boolean(imageSrc) && !failedSrcs[imageSrc];
  const manualStandings = isRoundPublished ? roundTable?.manualStandings ?? [] : [];
  const displayMode = roundTable?.displayMode ?? 'image';

  const showImage =
    isRoundPublished && (displayMode === 'image' || displayMode === 'both') && hasImage;
  const showManualTable =
    isRoundPublished &&
    (displayMode === 'manual' ||
      displayMode === 'both' ||
      (!hasImage && manualStandings.length > 0)) &&
    manualStandings.length > 0;

  useEffect(() => {
    if (!zoomOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomOpen(false);
        setZoomed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [zoomOpen]);

  return (
    <PageTransition className="min-h-[calc(100vh-72px)] w-full bg-[#090c12] text-[#F2F2F2] sm:min-h-[calc(100vh-84px)]">
      {/* Cabecera oscura */}
      <header className="mx-auto max-w-6xl px-4 pb-5 pt-5 sm:px-6 sm:pb-8 sm:pt-10 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-5 md:flex-row md:items-center md:gap-6">
          <div className="flex items-center justify-center md:justify-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/laps-logo.png"
              alt="L.A.P.S. - Liga Argentina de Pilotos de Simuladores"
              className="h-16 w-auto select-none object-contain sm:h-28 md:h-32"
              decoding="async"
            />
          </div>

          <div
            role="tablist"
            aria-label="Seleccionar clase"
            className="grid w-full grid-cols-3 items-center gap-1.5 rounded-2xl border border-white/10 bg-[#111622] p-1.5 shadow-sm sm:inline-flex sm:w-auto"
          >
            {CLASS_TABS.map((tab) => {
              const isActive = tab.value === selectedClass;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setSelectedClass(tab.value);
                    setSelectedChampId('');
                    setZoomOpen(false);
                    setZoomed(false);
                  }}
                  className={`relative whitespace-nowrap rounded-xl px-2 py-2 text-center text-xs font-bold tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#438FCB]/60 sm:px-5 sm:py-2.5 sm:text-sm ${
                    isActive ? 'text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="campeonatos-light-class-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Línea horizontal motorsport */}
      <div
        className="h-[3px] w-full bg-gradient-to-r from-[#0c1f3f] via-[#1d4ed8] to-[#00b8e6]"
        aria-hidden="true"
      />

      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-12 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-extrabold leading-tight tracking-tight text-[#F2F2F2] sm:text-3xl">
                Campeonato / {activeTab.label}
              </h1>
              {activeChamp && (
                <span className="inline-flex items-center rounded-full border border-[#438FCB]/30 bg-[#438FCB]/15 px-3 py-1 text-xs font-bold text-[#7cc4fa]">
                  {activeChamp.seasonCode} · Fecha {selectedRound} de 4
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm font-medium text-slate-400">
              {activeChamp
                ? `${activeChamp.name} · ${activeChamp.simulator} · ${activeChamp.raceDay}`
                : `${activeTab.simulator} · ${activeTab.schedule}`}
            </p>
            {activeChamp?.description && (
              <p className="mt-1 max-w-2xl text-xs text-slate-400 sm:text-sm">
                {activeChamp.description}
              </p>
            )}
          </div>

          {showImage && (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="inline-flex items-center rounded-xl border border-white/15 bg-[#111622] px-4 py-2 text-xs font-semibold text-slate-200 shadow-sm transition-colors hover:border-[#438FCB]/50 hover:text-white"
            >
              Ampliar imagen
            </button>
          )}
        </div>

        {/* Barra de Temporadas publicadas (selector) + Fechas (F1 a F4) */}
        {publishedChamps.length > 0 && (
          <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#111622] p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div className="flex items-center gap-2.5">
              <label
                htmlFor="campeonatos-season-selector"
                className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-400"
              >
                Temporada
              </label>
              <select
                id="campeonatos-season-selector"
                value={activeChamp?.id ?? ''}
                onChange={(e) => {
                  const found = publishedChamps.find((c) => c.id === e.target.value);
                  if (!found) return;
                  setSelectedChampId(found.id);
                  setSelectedRound(getLatestPublishedRound(found));
                  setZoomOpen(false);
                  setZoomed(false);
                }}
                className="w-full rounded-xl border border-white/15 bg-[#161c2a] px-3 py-2 text-base font-bold text-[#F2F2F2] shadow-sm focus:border-[#438FCB] focus:outline-none focus:ring-2 focus:ring-[#438FCB]/30 sm:w-auto sm:min-w-[240px] sm:text-sm"
              >
                {publishedChamps.map((champ) => (
                  <option key={champ.id} value={champ.id}>
                    {champ.seasonCode ? `${champ.seasonCode} — ${champ.name}` : champ.name}
                  </option>
                ))}
              </select>
            </div>

            <div
              role="tablist"
              aria-label="Seleccionar fecha del campeonato"
              className="grid w-full grid-cols-4 gap-1.5 sm:inline-flex sm:w-auto"
            >
              {ROUNDS.map((num) => {
                const isActive = selectedRound === num;
                const isPub = activeChamp?.roundTables?.[num]?.isPublished === true;
                return (
                  <button
                    key={num}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setSelectedRound(num);
                      setZoomOpen(false);
                      setZoomed(false);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition-colors sm:px-4 ${
                      isActive
                        ? 'bg-[#1d4ed8] text-white shadow-sm'
                        : isPub
                          ? 'border border-white/10 bg-[#161c2a] text-slate-200 hover:bg-white/10'
                          : 'bg-white/[0.04] text-slate-500 hover:bg-white/[0.08]'
                    }`}
                  >
                    <span>Fecha {num}</span>
                    {isPub && (
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          isActive ? 'bg-emerald-300' : 'bg-emerald-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Separador diagonal gris estilo Turismo Pista */}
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

        {/* Contenido publicado */}
        <div className="mt-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${selectedClass}-${activeChamp?.id ?? 'none'}-${selectedRound}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              {showImage && (
                <div className="overflow-hidden rounded-xl border border-white/10 bg-[#111622] shadow-[0_18px_44px_-18px_rgba(0,0,0,0.65)]">
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    aria-label={`Ampliar tabla de ${activeChamp?.name ?? activeTab.label} — Fecha ${selectedRound}`}
                    className="group relative block w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#438FCB]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imageSrc}
                      alt={`Tabla ${activeChamp?.name ?? activeTab.label} — Fecha ${selectedRound}`}
                      onError={() =>
                        setFailedSrcs((prev) => ({ ...prev, [imageSrc]: true }))
                      }
                      className="block h-auto w-full object-contain"
                    />
                  </button>
                </div>
              )}

              {showManualTable && (
                <div className="overflow-hidden rounded-xl border border-white/10 bg-[#111622] shadow-[0_18px_44px_-18px_rgba(0,0,0,0.65)]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#161c2a] px-4 py-3 sm:px-5">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#38bdf8]">
                      Tabla oficial — {activeChamp?.seasonCode} · Fecha {selectedRound}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      {manualStandings.length} pilotos
                    </span>
                  </div>
                  <div className="flex items-center justify-end bg-[#161c2a]/70 px-4 pt-2 text-[11px] text-slate-400 md:hidden">
                    Deslizá horizontalmente para ver la tabla completa
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-xs sm:text-sm">
                      <thead className="bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[11px] font-bold uppercase tracking-wider text-white">
                        <tr>
                          <th className="px-3 py-3 sm:px-4">Pos</th>
                          <th className="px-3 py-3 sm:px-4">Nº</th>
                          <th className="px-3 py-3 sm:px-4">Piloto</th>
                          <th className="px-3 py-3 sm:px-4">Auto</th>
                          <th className="px-3 py-3 text-center sm:px-4">PJ</th>
                          <th className="px-3 py-3 text-right sm:px-4">Vic.</th>
                          <th className="px-3 py-3 text-right sm:px-4">Pod.</th>
                          <th className="px-3 py-3 text-right sm:px-4">VR</th>
                          <th className="px-3 py-3 text-right sm:px-4">PTS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {manualStandings.map((row, idx) => (
                          <tr
                            key={row.id}
                            className="border-b border-white/[0.07] last:border-b-0 odd:bg-[#111622] even:bg-[#151b28] hover:bg-[#438FCB]/10"
                          >
                            <td className="px-3 py-2.5 font-extrabold tabular-nums sm:px-4">
                              <span
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs ${
                                  idx === 0
                                    ? 'bg-amber-400 text-slate-950'
                                    : idx === 1
                                      ? 'bg-slate-300 text-slate-900'
                                      : idx === 2
                                        ? 'bg-orange-300/80 text-slate-950'
                                        : 'text-slate-300'
                                }`}
                              >
                                {idx + 1}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-bold tabular-nums text-slate-400 sm:px-4">
                              #{row.carNumber}
                            </td>
                            <td className="px-3 py-2.5 font-bold text-[#F2F2F2] sm:px-4">
                              {row.pilotName}
                              {row.subLeague && (
                                <span className="ml-2 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                                  {row.subLeague}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-slate-300 sm:px-4">
                              {row.carModel}
                            </td>
                            <td className="px-3 py-2.5 text-center tabular-nums text-slate-300 sm:px-4">
                              {row.racesStarted}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-slate-200 sm:px-4">
                              {row.wins}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-slate-200 sm:px-4">
                              {row.podiums}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-slate-300 sm:px-4">
                              {row.fastestLaps}
                            </td>
                            <td className="px-3 py-2.5 text-right text-sm font-extrabold tabular-nums text-[#38bdf8] sm:px-4 sm:text-base">
                              {row.points}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {!showImage && !showManualTable && (
                <div className="overflow-hidden rounded-xl border border-white/10 bg-[#111622] shadow-[0_18px_44px_-18px_rgba(0,0,0,0.65)]">
                  <div className="bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-white sm:px-5">
                    {activeChamp
                      ? `${activeChamp.seasonCode} · ${activeTab.label} · Fecha ${selectedRound}`
                      : activeTab.label}
                  </div>

                  <div className="bg-[#111622] px-4 py-10 text-center sm:px-6 sm:py-16">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#161c2a] text-slate-400">
                      <ImageIcon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 text-lg font-bold text-[#F2F2F2]">
                      {activeChamp
                        ? `Fecha ${selectedRound} de ${activeChamp.seasonCode} aún sin publicar`
                        : `Sin campeonatos publicados en ${activeTab.label}`}
                    </h2>
                    <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                      Cargá la tabla de esta fecha (imagen o a mano), guardala y publicala
                      desde <strong>Admin → Campeonatos</strong>.
                    </p>
                    <Link
                      href="/admin"
                      prefetch={false}
                      className="mt-6 inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5"
                    >
                      Ir a Admin
                    </Link>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Lightbox de zoom a pantalla completa */}
      <AnimatePresence>
        {zoomOpen && hasImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              setZoomOpen(false);
              setZoomed(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-label={`Vista ampliada — ${activeChamp?.name ?? activeTab.label} Fecha ${selectedRound}`}
            className="fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-2 bg-slate-950/75 px-3 py-3 backdrop-blur-md sm:px-5"
            >
              <span className="truncate text-xs font-bold text-white sm:text-sm">
                {activeChamp?.seasonCode} · {activeTab.label} — Fecha {selectedRound}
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
                    setZoomOpen(false);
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
                src={imageSrc}
                alt={`Tabla ${activeChamp?.name ?? activeTab.label} — Fecha ${selectedRound}`}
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
