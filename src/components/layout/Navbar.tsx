'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { FileDown, Menu, X } from 'lucide-react';
import { LapsCrest } from '@/components/branding/LapsCrest';
import { useLapsStore } from '@/components/providers/StoreProvider';
import {
  FacebookBrandIcon,
  InstagramBrandIcon,
  WhatsAppBrandIcon,
  YouTubeBrandIcon,
} from '@/components/branding/SocialIcons';
import { LEAGUE_CONFIG, NAV_LINKS } from '@/config/league';
import { buildWhatsAppDirectUrl, cn } from '@/lib/utils';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data, isAdmin, adminEmail, signOutAdmin } = useLapsStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [ytMenuOpen, setYtMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const whatsappUrl = buildWhatsAppDirectUrl(undefined, data.siteContent.whatsappNumber);

  const handleMobileSignOut = async () => {
    await signOutAdmin();
    setMobileOpen(false);
    router.push('/admin/login');
    router.refresh();
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setYtMenuOpen(false);
  }, [pathname]);

  return (
    <>
      <AnimatePresence>
        {mobileOpen && (
          <motion.button
            type="button"
            aria-label="Cerrar menú móvil"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-[2px] lg:hidden"
          />
        )}
      </AnimatePresence>

      <header
        data-laps-navbar=""
        className="pointer-events-none fixed inset-x-0 top-2.5 z-50 px-3 sm:top-3.5 sm:px-6 lg:px-8"
      >
        <div
          className={cn(
            'pointer-events-auto relative mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 rounded-full border px-3.5 backdrop-blur-2xl transition-all duration-300 sm:h-16 sm:px-6',
            scrolled
              ? 'border-white/15 bg-[#05080f]/95 shadow-[0_18px_44px_-14px_rgba(0,0,0,0.65)]'
              : 'border-white/10 bg-[#070d19]/92 shadow-[0_14px_36px_-14px_rgba(0,0,0,0.5)]'
          )}
        >
          {/* Logo oficial flotante */}
          <Link
            href="/"
            className="group flex items-center gap-2.5 focus:outline-none"
            onClick={() => setMobileOpen(false)}
          >
            <LapsCrest
              size="sm"
              className="transition-transform duration-300 group-hover:scale-105"
            />
            <span className="hidden text-sm font-bold tracking-tight text-white transition-colors group-hover:text-[#38bdf8] lg:inline">
              Liga LAPS
            </span>
          </Link>

          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-sm font-extrabold tracking-wide text-white transition-colors hover:text-[#38bdf8] sm:text-base lg:hidden"
          >
            Liga LAPS
          </Link>

          {/* Navegacion central */}
          <nav
            className="hidden items-center gap-0.5 rounded-full border border-white/10 bg-white/5 p-1 lg:flex"
            aria-label="Navegación principal"
          >
            {NAV_LINKS.map((item) => {
              const active =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={item.href === '/admin' ? false : undefined}
                  className={cn(
                    'relative whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors xl:px-3.5 xl:text-[13px]',
                    active ? 'text-white' : 'text-slate-300 hover:text-white'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="navbar-active-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0284c7] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <span>{item.label}</span>
                    {item.href === '/admin' && isAdmin && (
                      <span
                        aria-label="Sesión admin activa"
                        className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                      />
                    )}
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* Redes, indicador Admin y WhatsApp */}
          <div className="hidden items-center gap-1.5 sm:flex">
            {isAdmin && (
              <Link
                href="/admin"
                prefetch={false}
                title={adminEmail ? `Conectado como ${adminEmail}` : 'Conectado como Admin'}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 transition-colors hover:bg-emerald-500/25"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>Modo Admin</span>
              </Link>
            )}
            <div className="hidden items-center gap-0.5 pr-1 xl:flex">
              <a
                href={LEAGUE_CONFIG.socials.instagram}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram de L.A.P.S."
                className="rounded-full p-1.5 transition-transform duration-200 hover:scale-110"
              >
                <InstagramBrandIcon className="h-5 w-5" />
              </a>
              <div
                className="relative"
                onMouseEnter={() => setYtMenuOpen(true)}
                onMouseLeave={() => setYtMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setYtMenuOpen((prev) => !prev)}
                  aria-label="Canales de YouTube de L.A.P.S."
                  aria-expanded={ytMenuOpen}
                  className="inline-flex rounded-full p-1.5 transition-transform duration-200 hover:scale-110"
                >
                  <YouTubeBrandIcon className="h-5 w-5" />
                </button>
                <AnimatePresence>
                  {ytMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 top-full z-50 mt-1.5 w-44 rounded-2xl border border-white/15 bg-[#05080f]/95 p-1.5 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.75)] backdrop-blur-xl"
                    >
                      <a
                        href={LEAGUE_CONFIG.socials.youtubeC1}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => setYtMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10"
                      >
                        <YouTubeBrandIcon className="h-4 w-5 shrink-0" />
                        <span>YouTube C1</span>
                      </a>
                      <a
                        href={LEAGUE_CONFIG.socials.youtubeC2Ams}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => setYtMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10"
                      >
                        <YouTubeBrandIcon className="h-4 w-5 shrink-0" />
                        <span>YouTube C2 y AMS</span>
                      </a>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <a
                href={LEAGUE_CONFIG.socials.facebook}
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook de L.A.P.S."
                className="rounded-full p-1.5 transition-transform duration-200 hover:scale-110"
              >
                <FacebookBrandIcon className="h-5 w-5" />
              </a>
            </div>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-shimmer inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-all hover:scale-[1.03] hover:bg-white/15"
            >
              <WhatsAppBrandIcon className="h-5 w-5" />
              <span>WhatsApp</span>
            </a>
          </div>

          {/* Indicador móvil + Toggle móvil */}
          <div className="flex items-center gap-1.5 lg:hidden">
            {isAdmin && (
              <Link
                href="/admin"
                prefetch={false}
                aria-label="Estás conectado como Admin"
                className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300 sm:hidden"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>Admin</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={mobileOpen}
              className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/10 p-2 text-white transition-colors hover:bg-white/15"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Menu movil flotante */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto mx-auto mt-2.5 max-h-[calc(100dvh-5.5rem)] max-w-6xl overflow-y-auto rounded-3xl border border-white/15 bg-[#05080f]/96 p-4 shadow-[0_22px_50px_-14px_rgba(0,0,0,0.7)] backdrop-blur-2xl lg:hidden"
            >
              {isAdmin && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                      <span>Estás como Admin</span>
                    </p>
                    {adminEmail && (
                      <p className="mt-0.5 truncate text-[11px] text-slate-300">
                        {adminEmail}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Link
                      href="/admin"
                      prefetch={false}
                      onClick={() => setMobileOpen(false)}
                      className="rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      Panel
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleMobileSignOut()}
                      className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/15"
                    >
                      Salir
                    </button>
                  </div>
                </div>
              )}

              <nav className="grid grid-cols-2 gap-1.5" aria-label="Menú móvil">
                {NAV_LINKS.map((item) => {
                  const active =
                    item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'flex min-h-[44px] items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                        active
                          ? 'bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0284c7] text-white shadow-sm'
                          : 'text-slate-200 hover:bg-white/10 hover:text-white'
                      )}
                    >
                      <span>{item.label}</span>
                      {item.href === '/admin' && isAdmin && (
                        <span
                          aria-label="Sesión admin activa"
                          className="h-2 w-2 rounded-full bg-emerald-400"
                        />
                      )}
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                <p className="mb-2 text-xs font-bold tracking-wide text-white">
                  Ver reglamento
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={LEAGUE_CONFIG.regulations.amsPdf}
                    download="Reglamento-LAPS-AMS.pdf"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-2 text-xs font-bold text-white transition-colors hover:bg-white/15"
                  >
                    <FileDown className="h-3.5 w-3.5 shrink-0 text-white/85" aria-hidden="true" />
                    <span>AMS</span>
                  </a>
                  <a
                    href={LEAGUE_CONFIG.regulations.c1c2Pdf}
                    download="Reglamento-LAPS-C1-C2.pdf"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-2 text-xs font-bold text-white transition-colors hover:bg-white/15"
                  >
                    <FileDown className="h-3.5 w-3.5 shrink-0 text-white/85" aria-hidden="true" />
                    <span>rF</span>
                  </a>
                </div>
              </div>

              <div className="mt-3 space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={LEAGUE_CONFIG.socials.youtubeC1}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/15"
                  >
                    <YouTubeBrandIcon className="h-4 w-5" />
                    <span>YT C1</span>
                  </a>
                  <a
                    href={LEAGUE_CONFIG.socials.youtubeC2Ams}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/15"
                  >
                    <YouTubeBrandIcon className="h-4 w-5" />
                    <span>YT C2 / AMS</span>
                  </a>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <a
                      href={LEAGUE_CONFIG.socials.instagram}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Instagram"
                      className="rounded-full bg-white/10 p-2 shadow-sm transition-transform hover:scale-110 hover:bg-white/15"
                    >
                      <InstagramBrandIcon className="h-5 w-5" />
                    </a>
                    <a
                      href={LEAGUE_CONFIG.socials.facebook}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Facebook"
                      className="rounded-full bg-white/10 p-2 shadow-sm transition-transform hover:scale-110 hover:bg-white/15"
                    >
                      <FacebookBrandIcon className="h-5 w-5" />
                    </a>
                  </div>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-white/15"
                  >
                    <WhatsAppBrandIcon className="h-4 w-4" />
                    <span>WhatsApp Liga</span>
                  </a>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}
