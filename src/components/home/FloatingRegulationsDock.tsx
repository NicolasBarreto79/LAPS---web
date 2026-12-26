'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FileDown } from 'lucide-react';
import { LEAGUE_CONFIG } from '@/config/league';

const REGULATION_LINKS = [
  {
    id: 'ams',
    label: 'AMS',
    href: LEAGUE_CONFIG.regulations.amsPdf,
    download: 'Reglamento-LAPS-AMS.pdf',
  },
  {
    id: 'rf',
    label: 'rF',
    href: LEAGUE_CONFIG.regulations.c1c2Pdf,
    download: 'Reglamento-LAPS-C1-C2.pdf',
  },
] as const;

export function FloatingRegulationsDock() {
  const shouldReduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Cerrar opciones de reglamento"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-transparent"
        />
      )}

      <aside
        aria-label="Reglamentos"
        className="pointer-events-none absolute right-3 top-[13%] z-40 flex flex-col items-end sm:right-5 sm:top-[20%] lg:right-6 lg:top-[22%]"
      >
        <button
          type="button"
          aria-expanded={open}
          aria-controls="laps-regulations-menu"
          onClick={() => setOpen((prev) => !prev)}
          className="group pointer-events-auto relative inline-flex flex-col items-end bg-transparent py-1 text-right text-xs font-bold tracking-wide text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] transition-transform duration-300 ease-out hover:-translate-x-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:text-sm"
        >
          <motion.span
            animate={
              shouldReduceMotion || open
                ? undefined
                : { y: [0, -2, 0], opacity: [0.88, 1, 0.88] }
            }
            transition={
              shouldReduceMotion
                ? undefined
                : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
            }
            className="inline-block"
          >
            Ver reglamento
          </motion.span>
          <span
            aria-hidden="true"
            className="mt-1 h-[2px] w-full rounded-full bg-gradient-to-r from-[#438FCB] via-[#38bdf8] to-[#438FCB] shadow-[0_0_8px_rgba(67,143,203,0.75)] transition-all duration-300 group-hover:brightness-125"
          />
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              id="laps-regulations-menu"
              role="menu"
              aria-label="Opciones de reglamento"
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto mt-2 flex min-w-[110px] flex-col gap-1 rounded-xl border border-white/15 bg-[#050608]/95 p-1.5 shadow-[0_14px_34px_-10px_rgba(0,0,0,0.85)] backdrop-blur-xl"
            >
              {REGULATION_LINKS.map((item) => (
                <a
                  key={item.id}
                  role="menuitem"
                  href={item.href}
                  download={item.download}
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-white/10 sm:text-sm"
                >
                  <span>{item.label}</span>
                  <FileDown className="h-3.5 w-3.5 shrink-0 text-white/80" aria-hidden="true" />
                </a>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </aside>
    </>
  );
}
