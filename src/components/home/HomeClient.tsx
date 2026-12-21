'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { WhatsAppBrandIcon, YouTubeBrandIcon } from '@/components/branding/SocialIcons';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { LapsCrest } from '@/components/branding/LapsCrest';
import { FadeIn } from '@/components/motion/FadeIn';
import { PageTransition } from '@/components/motion/PageTransition';
import { HeroWinnersCarousel } from '@/components/home/HeroWinnersCarousel';
import { FeaturedYouTubeBanner } from '@/components/home/FeaturedYouTubeBanner';
import { HomeChampionshipsSnapshot } from '@/components/home/HomeChampionshipsSnapshot';
import { SponsorsCarousel } from '@/components/home/SponsorsCarousel';
import { NextRaceCountdown } from '@/components/home/NextRaceCountdown';
import { UpcomingSeasonsSection } from '@/components/home/UpcomingSeasonsSection';
import { LEAGUE_CONFIG } from '@/config/league';
import { buildWhatsAppDirectUrl } from '@/lib/utils';

const HERO_CARD_STYLE =
  'border border-slate-200 bg-white bg-gradient-to-br from-white via-slate-50 to-slate-100/80 shadow-[0_14px_36px_-16px_rgba(15,23,42,0.12)]';

export function HomeClient() {
  const { data } = useLapsStore();
  const sc = data.siteContent;

  return (
    <PageTransition className="relative w-full overflow-x-clip bg-white text-slate-900">
      {/* BANDA 1: HERO CON CARRUSEL DE ULTIMOS GANADORES */}
      <section className="relative z-10 overflow-hidden pb-12 pt-5 sm:pb-16 sm:pt-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-5 flex flex-col gap-4 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
            <div className="border-l-4 border-[#1d4ed8] pl-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1d4ed8] sm:text-xs">
                Temporada {sc.currentSeason}
              </p>
              <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {sc.heroTitle}
              </h1>
              <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
                {sc.heroSubtitle}
              </p>
            </div>

            {/* Reglamentos PDF arriba a la derecha */}
            <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center">
              <a
                href={LEAGUE_CONFIG.regulations.c1c2Pdf}
                download="Reglamento-LAPS-C1-C2.pdf"
                className="inline-flex min-w-0 flex-col items-start rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-left shadow-sm transition-colors hover:border-[#1d4ed8]/45 hover:bg-sky-50/70 sm:px-3.5"
              >
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#1d4ed8]">
                  PDF · Descargar
                </span>
                <span className="truncate text-xs font-extrabold text-slate-900">
                  Reglamento C1 y C2
                </span>
              </a>
              <a
                href={LEAGUE_CONFIG.regulations.amsPdf}
                download="Reglamento-LAPS-AMS.pdf"
                className="inline-flex min-w-0 flex-col items-start rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-left shadow-sm transition-colors hover:border-[#0099cc]/50 hover:bg-sky-50/70 sm:px-3.5"
              >
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#0088b8]">
                  PDF · Descargar
                </span>
                <span className="truncate text-xs font-extrabold text-slate-900">
                  Reglamento AMS
                </span>
              </a>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <HeroWinnersCarousel />
          </motion.div>
        </div>
      </section>

      {/* BANDA 2: INSCRIPCIONES Y PROXIMA FECHA */}
      <section className="relative z-10 border-y border-slate-200/80 bg-slate-50/75 py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 border-l-4 border-[#1d4ed8] pl-3.5 sm:mb-8">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1d4ed8] sm:text-xs">
              Sumate a la grilla
            </p>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {sc.registrationSectionTitle}
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
              {sc.registrationSectionSubtitle}
            </p>
          </div>

          <div className="grid items-stretch gap-5 sm:gap-8 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.45, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white bg-gradient-to-br from-white via-slate-50 to-sky-50/70 p-5 shadow-[0_14px_36px_-16px_rgba(15,23,42,0.12)] sm:rounded-3xl sm:p-8 lg:col-span-7 lg:p-9"
            >
              <div
                aria-hidden="true"
                className="telemetry-grid pointer-events-none absolute inset-0 opacity-50"
                style={{
                  maskImage:
                    'radial-gradient(ellipse 85% 80% at 80% 20%, black 10%, transparent 78%)',
                  WebkitMaskImage:
                    'radial-gradient(ellipse 85% 80% at 80% 20%, black 10%, transparent 78%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-[#0099cc]/10 blur-[90px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-[#1d4ed8]/10 blur-[90px]"
              />

              <div className="relative z-10">
                <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
                  <LapsCrest size="md" />
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-[#1d4ed8]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0c2348] sm:px-3 sm:text-xs">
                      {sc.registrationBadge}
                    </span>
                    <h3 className="mt-2 text-xl font-extrabold leading-snug tracking-tight text-[#0c2348] sm:text-3xl">
                      {sc.registrationCardTitle}
                    </h3>
                  </div>
                </div>

                <p className="mt-3 max-w-xl text-sm font-medium leading-relaxed text-slate-700 sm:mt-4 sm:text-base">
                  {sc.registrationCardDescription}
                </p>
              </div>

              <div className="relative z-10 mt-6 flex flex-col gap-2.5 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <Link
                  href="/inscripcion"
                  className="btn-shimmer inline-flex w-full items-center justify-center rounded-2xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-3 text-sm font-bold text-white shadow-[0_4px_12px_-4px_rgba(15,23,42,0.28)] transition-transform duration-200 hover:-translate-y-0.5 hover:brightness-110 sm:w-auto sm:px-6 sm:py-3.5"
                >
                  <span>{sc.registrationCtaLabel}</span>
                </Link>
                <div className="grid grid-cols-2 gap-2.5 sm:contents">
                  <Link
                    href="/campeonatos"
                    className="inline-flex items-center justify-center rounded-2xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-900 shadow-sm transition-colors hover:bg-slate-100 sm:px-5 sm:py-3.5 sm:text-sm"
                  >
                    <span className="truncate">Campeonatos</span>
                  </Link>
                  <a
                    href={buildWhatsAppDirectUrl()}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-shimmer inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#25D366] px-3 py-2.5 text-xs font-bold text-white shadow-soft transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#1ebe5d] sm:gap-2 sm:px-5 sm:py-3.5 sm:text-sm"
                  >
                    <WhatsAppBrandIcon inverted className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                    <span>Consultas</span>
                  </a>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-5"
            >
              <NextRaceCountdown />
            </motion.div>
          </div>
        </div>
      </section>

      {/* BANDA 3: PROXIMOS CAMPEONATOS — INSCRIBITE A LA NUEVA TEMPORADA */}
      <section className="relative z-10 bg-white py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <FadeIn>
            <UpcomingSeasonsSection />
          </FadeIn>
        </div>
      </section>

      {/* BANDA 4: YOUTUBE */}
      <section className="relative z-10 border-y border-slate-200/80 bg-slate-50/75 py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
            <div className="border-l-4 border-[#1d4ed8] pl-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1d4ed8] sm:text-xs">
                Transmisiones oficiales
              </p>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {sc.youtubeTitle}
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
                {sc.youtubeSubtitle}
              </p>
            </div>

            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
              <a
                href={LEAGUE_CONFIG.socials.youtubeC1}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 shadow-sm transition-all hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-50/60 sm:px-3.5"
              >
                <YouTubeBrandIcon className="h-4 w-5 shrink-0" />
                <span className="truncate">YouTube C1</span>
              </a>
              <a
                href={LEAGUE_CONFIG.socials.youtubeC2Ams}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 shadow-sm transition-all hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-50/60 sm:px-3.5"
              >
                <YouTubeBrandIcon className="h-4 w-5 shrink-0" />
                <span className="truncate">YT C2 y AMS</span>
              </a>
            </div>
          </div>

          <FadeIn>
            <FeaturedYouTubeBanner youtubeUrl={data.featuredYoutubeUrl} />
          </FadeIn>
        </div>
      </section>

      {/* BANDA 5: CAMPEONATOS ACTUALIZADOS (CARRUSEL EN MOVIL, 3 COLUMNAS EN DESKTOP) */}
      <section className="relative z-10 bg-white py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <FadeIn delay={0.05}>
            <HomeChampionshipsSnapshot />
          </FadeIn>
        </div>
      </section>

      {/* BANDA 6: TIEMPOS EN VIVO */}
      <section className="relative z-10 border-y border-slate-200/80 bg-slate-50/75 py-12 sm:py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 border-l-4 border-[#1d4ed8] pl-3.5 sm:mb-8">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1d4ed8] sm:text-xs">
              Telemetría en pista
            </p>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {sc.liveTimingTitle}
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
              {sc.liveTimingSubtitle}
            </p>
          </div>

          <FadeIn delay={0.08}>
            <motion.div
              whileHover={{ y: -3 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className={`relative flex flex-col items-start justify-between gap-4 overflow-hidden rounded-2xl p-5 sm:flex-row sm:items-center sm:gap-5 sm:rounded-3xl sm:px-9 sm:py-7 ${HERO_CARD_STYLE}`}
            >
              <div
                aria-hidden="true"
                className="checkered-racing-bg pointer-events-none absolute inset-0"
                style={{
                  maskImage:
                    'linear-gradient(90deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 45%, rgba(0,0,0,0.9) 100%)',
                  WebkitMaskImage:
                    'linear-gradient(90deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 45%, rgba(0,0,0,0.9) 100%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#0099cc]/10 blur-[70px]"
              />

              <div className="relative z-10 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1d4ed8]">
                    Live Timing
                  </span>
                </div>
                <p className="mt-0.5 text-base font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                  {sc.liveTimingHeadline}
                </p>
                <p className="text-xs font-medium text-slate-700 sm:text-sm">
                  Tiempos de pista actualizados en tiempo real · rFactor y Automobilista
                </p>
              </div>

              <a
                href={sc.liveTimingUrl || LEAGUE_CONFIG.liveTimingUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-shimmer relative z-10 inline-flex w-full shrink-0 items-center justify-center rounded-2xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-6 py-3 text-sm font-bold text-white shadow-[0_4px_12px_-4px_rgba(15,23,42,0.28)] transition-transform duration-200 hover:-translate-y-0.5 hover:brightness-110 sm:w-auto sm:py-3.5"
              >
                <span>Ver tiempos en vivo</span>
              </a>
            </motion.div>
          </FadeIn>
        </div>
      </section>

      {/* BANDA 7: CARRUSEL DE SPONSORS (ANCHO COMPLETO DE LA WEB) */}
      <SponsorsCarousel />
    </PageTransition>
  );
}
