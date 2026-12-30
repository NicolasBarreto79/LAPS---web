'use client';

import Link from 'next/link';
import { LapsCrest } from '@/components/branding/LapsCrest';
import { useLapsStore } from '@/components/providers/StoreProvider';
import {
  FacebookBrandIcon,
  InstagramBrandIcon,
  WhatsAppBrandIcon,
  YouTubeBrandIcon,
} from '@/components/branding/SocialIcons';
import { LEAGUE_CONFIG, NAV_LINKS } from '@/config/league';
import { buildWhatsAppDirectUrl } from '@/lib/utils';

const COMPACT_DAY_MAP: Record<string, string> = {
  Lunes: 'Lun',
  Martes: 'Mar',
  Miércoles: 'Mié',
  Jueves: 'Jue',
  Viernes: 'Vie',
  Sábado: 'Sáb',
  Domingo: 'Dom',
};

function getCompactClass(raceClass: string): string {
  return raceClass === 'Automobilista' ? 'AMS' : raceClass;
}

export function Footer() {
  const { data } = useLapsStore();
  const year = new Date().getFullYear();

  return (
    <footer className="relative mt-0 overflow-hidden border-t border-white/10 bg-[#050608] text-[#F2F2F2]">
      {/* Línea superior sutil con acento celeste del Hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[2px] w-full bg-gradient-to-r from-transparent via-[#438FCB]/65 to-transparent"
      />

      {/* Fondo estático radial idéntico al Hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 72% 48%, rgba(67, 143, 203, 0.14) 0%, rgba(16, 18, 22, 0.5) 38%, rgba(5, 6, 8, 1) 74%)',
        }}
      />

      {/* Líneas diagonales y grilla vertical sutiles idénticas al Hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(122deg, transparent 0px, transparent 96px, rgba(67, 143, 203, 0.28) 96px, rgba(67, 143, 203, 0.28) 97px, transparent 97px, transparent 210px, rgba(56, 189, 248, 0.16) 210px, rgba(56, 189, 248, 0.16) 211px)',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(102, 107, 114, 0.45) 0px, rgba(102, 107, 114, 0.45) 1px, transparent 1px, transparent 160px)',
          }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        <div className="grid gap-4 md:grid-cols-2 md:gap-10 lg:grid-cols-4">
          {/* Identidad con logo oficial sin marco */}
          <div className="space-y-2.5 sm:space-y-4">
            <Link
              href="/"
              className="flex items-center gap-3 sm:inline-flex sm:flex-col sm:items-start sm:gap-2"
            >
              <LapsCrest size="sm" className="shrink-0 sm:hidden" />
              <LapsCrest size="md" className="hidden sm:inline-flex" />
              <span className="text-xs leading-tight text-slate-400">
                {LEAGUE_CONFIG.fullName}
              </span>
            </Link>

            <div className="inline-flex items-center gap-2 rounded-xl border border-[#438FCB]/30 bg-[#101216]/90 px-2.5 py-1.5 text-[11px] font-semibold text-[#F2F2F2] sm:px-3.5 sm:py-2 sm:text-xs">
              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#38bdf8]" />
              <span className="sm:hidden">Pago: Transferencia Bancaria</span>
              <span className="hidden sm:inline">
                Único medio de pago: Transferencia Bancaria
              </span>
            </div>
          </div>

          {/* Mobile: Navegación + Calendario agrupados en 2 columnas · Desktop: columnas independientes */}
          <div className="grid grid-cols-2 gap-4 border-y border-white/[0.08] py-4 md:contents">
            {/* Secciones */}
            <div>
              <h4 className="font-hero-kicker text-[11px] uppercase tracking-[0.18em] text-[#38bdf8] sm:text-xs sm:tracking-[0.2em]">
                Navegación
              </h4>
              <ul className="mt-2.5 grid grid-cols-2 gap-x-2 gap-y-1.5 text-xs text-slate-300 sm:mt-4 sm:block sm:space-y-2.5 sm:text-sm">
                {NAV_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      prefetch={link.href === '/admin' ? false : undefined}
                      className="transition-colors hover:text-[#438FCB]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Calendario semanal */}
            <div>
              <h4 className="font-hero-kicker text-[11px] uppercase tracking-[0.18em] text-[#38bdf8] sm:text-xs sm:tracking-[0.2em]">
                Horarios
              </h4>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300 sm:mt-4 sm:space-y-3 sm:text-sm">
                {LEAGUE_CONFIG.weeklySchedule.map((item) => {
                  const shortDay = COMPACT_DAY_MAP[item.day] ?? item.day.slice(0, 3);
                  const shortClass = getCompactClass(item.raceClass);
                  return (
                    <li key={item.raceClass} className="flex flex-col">
                      <span className="font-semibold text-[#F2F2F2] sm:hidden">
                        {shortDay} · {shortClass}{' '}
                        <span className="font-normal text-slate-400">22:00 hs</span>
                      </span>
                      <span className="hidden font-semibold text-[#F2F2F2] sm:inline">
                        {item.day} · {item.raceClass} ({item.simulator})
                      </span>
                      <span className="hidden text-xs text-slate-400 sm:inline">
                        {item.time}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Comunidad */}
          <div>
            <h4 className="font-hero-kicker text-[11px] uppercase tracking-[0.18em] text-[#38bdf8] sm:text-xs sm:tracking-[0.2em]">
              Comunidad Oficial
            </h4>
            <p className="mt-4 hidden text-sm text-slate-300 sm:block">
              Seguí transmisiones, campeonatos y enviá comprobantes de transferencia por
              WhatsApp.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 sm:mt-4 sm:gap-2.5">
              <a
                href={buildWhatsAppDirectUrl(undefined, data.siteContent.whatsappNumber)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#101216]/85 px-3 py-1.5 text-[11px] font-semibold text-[#F2F2F2] shadow-sm transition-all hover:scale-[1.03] hover:border-[#438FCB]/50 hover:bg-[#171d27] sm:gap-2 sm:px-4 sm:py-2 sm:text-xs"
              >
                <WhatsAppBrandIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                <span>WhatsApp</span>
              </a>
              <a
                href={LEAGUE_CONFIG.socials.instagram}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="rounded-full border border-white/15 bg-[#101216]/85 p-1.5 text-[#F2F2F2] shadow-sm transition-all hover:scale-110 hover:border-[#438FCB]/50 hover:bg-[#171d27] sm:p-2"
              >
                <InstagramBrandIcon className="h-4 w-4 sm:h-5 sm:w-5" />
              </a>
              <a
                href={LEAGUE_CONFIG.socials.youtubeC1}
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube Clase 1"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#101216]/85 px-2.5 py-1.5 text-[11px] font-semibold text-[#F2F2F2] shadow-sm transition-all hover:scale-[1.03] hover:border-[#438FCB]/50 hover:bg-[#171d27] sm:px-3 sm:py-2"
              >
                <YouTubeBrandIcon className="h-4 w-4 sm:w-5" />
                <span>YT C1</span>
              </a>
              <a
                href={LEAGUE_CONFIG.socials.youtubeC2Ams}
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube Clase 2 y AMS"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#101216]/85 px-2.5 py-1.5 text-[11px] font-semibold text-[#F2F2F2] shadow-sm transition-all hover:scale-[1.03] hover:border-[#438FCB]/50 hover:bg-[#171d27] sm:px-3 sm:py-2"
              >
                <YouTubeBrandIcon className="h-4 w-4 sm:w-5" />
                <span>YT C2/AMS</span>
              </a>
              <a
                href={LEAGUE_CONFIG.socials.facebook}
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="rounded-full border border-white/15 bg-[#101216]/85 p-1.5 text-[#F2F2F2] shadow-sm transition-all hover:scale-110 hover:border-[#438FCB]/50 hover:bg-[#171d27] sm:p-2"
              >
                <FacebookBrandIcon className="h-4 w-4 sm:h-5 sm:w-5" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#101216]/80 px-3.5 py-2.5 text-center text-[11px] text-slate-400 sm:mt-10 sm:flex-row sm:px-5 sm:py-4 sm:text-left sm:text-xs">
          <p className="sm:hidden">© {year} L.A.P.S. · rFactor & Automobilista</p>
          <p className="hidden sm:block">© {year} L.A.P.S. — {LEAGUE_CONFIG.fullName}.</p>
          <p className="hidden sm:block">
            rFactor & Automobilista · Clasificación exclusivamente individual por piloto.
          </p>
        </div>
      </div>
    </footer>
  );
}
