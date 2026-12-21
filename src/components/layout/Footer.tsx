import Link from 'next/link';
import { LapsCrest } from '@/components/branding/LapsCrest';
import {
  FacebookBrandIcon,
  InstagramBrandIcon,
  WhatsAppBrandIcon,
  YouTubeBrandIcon,
} from '@/components/branding/SocialIcons';
import { LEAGUE_CONFIG, NAV_LINKS } from '@/config/league';
import { buildWhatsAppDirectUrl } from '@/lib/utils';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="carbon-fiber-glossy mt-12 border-t border-white/15 text-slate-300 sm:mt-20">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid gap-8 sm:gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Identidad con logo oficial sin marco */}
          <div className="space-y-4">
            <Link href="/" className="inline-flex flex-col items-start gap-2">
              <LapsCrest size="md" />
              <span className="text-xs text-slate-400">{LEAGUE_CONFIG.fullName}</span>
            </Link>
            <p className="text-sm leading-relaxed text-slate-300">
              Liga argentina de automovilismo virtual en rFactor y Automobilista. Todas las
              competencias son 100% individuales por piloto.
            </p>
            <div className="inline-flex items-center rounded-xl border border-[#38bdf8]/25 bg-[#0c2348]/80 px-3.5 py-2 text-xs font-semibold text-sky-200">
              <span>Único medio de pago: Transferencia Bancaria</span>
            </div>
          </div>

          {/* Secciones */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">
              Navegación
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="transition-colors hover:text-[#38bdf8]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Calendario semanal */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">
              Calendario Semanal
            </h4>
            <ul className="mt-4 space-y-3 text-sm text-slate-300">
              {LEAGUE_CONFIG.weeklySchedule.map((item) => (
                <li key={item.raceClass} className="flex flex-col">
                  <span className="font-semibold text-white">
                    {item.day} · {item.raceClass} ({item.simulator})
                  </span>
                  <span className="text-xs text-slate-400">{item.time}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Comunidad */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">
              Comunidad Oficial
            </h4>
            <p className="mt-4 text-sm text-slate-300">
              Seguí transmisiones, resultados semanales y enviá comprobantes de transferencia por
              WhatsApp.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <a
                href={buildWhatsAppDirectUrl()}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:scale-[1.03] hover:bg-white/15"
              >
                <WhatsAppBrandIcon className="h-5 w-5" />
                <span>WhatsApp</span>
              </a>
              <a
                href={LEAGUE_CONFIG.socials.instagram}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="rounded-full border border-white/10 bg-white/10 p-2 text-white shadow-sm transition-transform hover:scale-110 hover:bg-white/15"
              >
                <InstagramBrandIcon className="h-5 w-5" />
              </a>
              <a
                href={LEAGUE_CONFIG.socials.youtubeC1}
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube Clase 1"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-2 text-[11px] font-semibold text-white shadow-sm transition-all hover:scale-[1.03] hover:bg-white/15"
              >
                <YouTubeBrandIcon className="h-4 w-5" />
                <span>YT C1</span>
              </a>
              <a
                href={LEAGUE_CONFIG.socials.youtubeC2Ams}
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube Clase 2 y AMS"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-2 text-[11px] font-semibold text-white shadow-sm transition-all hover:scale-[1.03] hover:bg-white/15"
              >
                <YouTubeBrandIcon className="h-4 w-5" />
                <span>YT C2 / AMS</span>
              </a>
              <a
                href={LEAGUE_CONFIG.socials.facebook}
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="rounded-full border border-white/10 bg-white/10 p-2 text-white shadow-sm transition-transform hover:scale-110 hover:bg-white/15"
              >
                <FacebookBrandIcon className="h-5 w-5" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-center text-xs text-slate-400 sm:flex-row sm:px-5 sm:py-4 sm:text-left">
          <p>© {year} L.A.P.S. — {LEAGUE_CONFIG.fullName}.</p>
          <p>rFactor & Automobilista · Clasificación exclusivamente individual por piloto.</p>
        </div>
      </div>
    </footer>
  );
}
