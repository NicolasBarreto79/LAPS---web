'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { WhatsAppBrandIcon, YouTubeBrandIcon } from '@/components/branding/SocialIcons';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { LapsCrest } from '@/components/branding/LapsCrest';
import { FadeIn } from '@/components/motion/FadeIn';
import { PageTransition } from '@/components/motion/PageTransition';
import { HeroWinnersCarousel } from '@/components/home/HeroWinnersCarousel';
import { CinematicHero } from '@/components/home/CinematicHero';
import { FloatingRegulationsDock } from '@/components/home/FloatingRegulationsDock';
import { FeaturedYouTubeBanner } from '@/components/home/FeaturedYouTubeBanner';
import { HomeChampionshipsSnapshot } from '@/components/home/HomeChampionshipsSnapshot';
import { LiveTimingWidget } from '@/components/home/LiveTimingWidget';
import { NextRaceCountdown } from '@/components/home/NextRaceCountdown';
import { UpcomingSeasonsSection } from '@/components/home/UpcomingSeasonsSection';
import { LEAGUE_CONFIG } from '@/config/league';
import { buildWhatsAppDirectUrl } from '@/lib/utils';

export function HomeClient() {
  const { data } = useLapsStore();
  const sc = data.siteContent;

  return (
    <div className="relative w-full overflow-x-clip bg-[#090c12] text-[#F2F2F2]">
      {/* HERO PRINCIPAL + ACCESO FIJO A REGLAMENTOS DENTRO DEL HERO */}
      <div className="relative">
        <CinematicHero />
        <FloatingRegulationsDock />
      </div>

      <PageTransition className="relative w-full overflow-x-clip bg-[#090c12] text-[#F2F2F2]">
        {/* BANDA 1: CARRUSEL DE ULTIMOS GANADORES */}
        <section className="relative z-10 overflow-hidden bg-[#090c12] pb-12 pt-8 sm:pb-16 sm:pt-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-5 sm:mb-7">
              <div className="border-l-4 border-[#438FCB] pl-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#38bdf8] sm:text-sm">
                  Temporada {sc.currentSeason}
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#F2F2F2] sm:text-4xl">
                  {sc.heroTitle}
                </h2>
                <p className="mt-1.5 text-sm font-medium text-slate-300 sm:text-base">
                  {sc.heroSubtitle}
                </p>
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
        <section className="relative z-10 border-y border-white/[0.07] bg-[#0d111a] py-12 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-6 border-l-4 border-[#438FCB] pl-4 sm:mb-8">
              <p className="text-xs font-bold uppercase tracking-wider text-[#38bdf8] sm:text-sm">
                Sumate a la grilla
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#F2F2F2] sm:text-4xl">
                {sc.registrationSectionTitle}
              </h2>
              <p className="mt-1.5 text-sm font-medium text-slate-300 sm:text-base">
                {sc.registrationSectionSubtitle}
              </p>
            </div>

            <div className="grid items-stretch gap-5 sm:gap-8 lg:grid-cols-12">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.45, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#131926] via-[#101520] to-[#0c1628] p-5 shadow-[0_18px_44px_-18px_rgba(0,0,0,0.65)] sm:rounded-3xl sm:p-8 lg:col-span-7 lg:p-9"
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
                  className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-[#438FCB]/15 blur-[90px]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-[#1d4ed8]/15 blur-[90px]"
                />

                <div className="relative z-10">
                  <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
                    <LapsCrest size="md" />
                    <div className="min-w-0">
                      <span className="inline-block rounded-full border border-[#438FCB]/25 bg-[#438FCB]/15 px-2.5 py-1 text-[11px] font-semibold text-[#7cc4fa] sm:px-3 sm:text-xs">
                        {sc.registrationBadge}
                      </span>
                      <h3 className="mt-2 text-xl font-extrabold leading-snug tracking-tight text-[#F2F2F2] sm:text-3xl">
                        {sc.registrationCardTitle}
                      </h3>
                    </div>
                  </div>

                  <p className="mt-3 max-w-xl text-sm font-medium leading-relaxed text-slate-300 sm:mt-4 sm:text-base">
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
                      className="inline-flex items-center justify-center rounded-2xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-[#F2F2F2] shadow-sm transition-colors hover:bg-white/10 sm:px-5 sm:py-3.5 sm:text-sm"
                    >
                      <span className="truncate">Campeonatos</span>
                    </Link>
                    <a
                      href={buildWhatsAppDirectUrl(undefined, sc.whatsappNumber)}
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
                className="min-w-0 lg:col-span-5"
              >
                <NextRaceCountdown />
              </motion.div>
            </div>
          </div>
        </section>

        {/* BANDA 3: PROXIMOS CAMPEONATOS — INSCRIBITE A LA NUEVA TEMPORADA */}
        <section className="relative z-10 bg-[#090c12] py-12 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <FadeIn>
              <UpcomingSeasonsSection />
            </FadeIn>
          </div>
        </section>

        {/* BANDA 4: YOUTUBE */}
        <section className="relative z-10 border-y border-white/[0.07] bg-[#0d111a] py-12 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
              <div className="border-l-4 border-[#438FCB] pl-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#38bdf8] sm:text-sm">
                  Transmisiones oficiales
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#F2F2F2] sm:text-4xl">
                  {sc.youtubeTitle}
                </h2>
                <p className="mt-1.5 text-sm font-medium text-slate-300 sm:text-base">
                  {sc.youtubeSubtitle}
                </p>
              </div>

              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                <a
                  href={LEAGUE_CONFIG.socials.youtubeC1}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111622] px-3 py-2 text-xs font-bold text-[#F2F2F2] shadow-sm transition-all hover:-translate-y-0.5 hover:border-red-400/50 hover:bg-red-500/10 sm:px-3.5"
                >
                  <YouTubeBrandIcon className="h-4 w-5 shrink-0" />
                  <span className="truncate">YouTube C1</span>
                </a>
                <a
                  href={LEAGUE_CONFIG.socials.youtubeC2Ams}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#111622] px-3 py-2 text-xs font-bold text-[#F2F2F2] shadow-sm transition-all hover:-translate-y-0.5 hover:border-red-400/50 hover:bg-red-500/10 sm:px-3.5"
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
        <section className="relative z-10 bg-[#090c12] py-12 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <FadeIn delay={0.05}>
              <HomeChampionshipsSnapshot />
            </FadeIn>
          </div>
        </section>

        {/* BANDA 6: TIEMPOS EN VIVO (INTEGRADO EN LA WEB) */}
        <section className="relative z-10 border-t border-white/[0.07] bg-[#0d111a] py-12 sm:py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-6 border-l-4 border-[#438FCB] pl-4 sm:mb-8">
              <p className="text-xs font-bold uppercase tracking-wider text-[#38bdf8] sm:text-sm">
                Telemetría en pista
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#F2F2F2] sm:text-4xl">
                {sc.liveTimingTitle}
              </h2>
              <p className="mt-1.5 text-sm font-medium text-slate-300 sm:text-base">
                {sc.liveTimingSubtitle}
              </p>
            </div>

            <FadeIn delay={0.08}>
              <LiveTimingWidget
                liveTimingUrl={sc.liveTimingUrl || LEAGUE_CONFIG.liveTimingUrl}
                headline={sc.liveTimingHeadline}
              />
            </FadeIn>
          </div>
        </section>
      </PageTransition>
    </div>
  );
}
