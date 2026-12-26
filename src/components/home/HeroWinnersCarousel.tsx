'use client';

import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { LEAGUE_CONFIG } from '@/config/league';
import { cn } from '@/lib/utils';

const SLIDE_INTERVAL_MS = 5000;

export function HeroWinnersCarousel() {
  const { data } = useLapsStore();
  const slides =
    data.homeBanners.length > 0 ? data.homeBanners : LEAGUE_CONFIG.homeBanners;

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, slides.length]);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;
  const activeSlide = slides[safeIndex];
  const hasMultiple = slides.length > 1;

  const goNext = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const goPrev = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple) return;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    setPaused(true);
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple) return;
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    setPaused(false);
    if (startX === null) return;
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX !== 'number') return;
    const deltaX = endX - startX;
    if (Math.abs(deltaX) >= 40) {
      if (deltaX < 0) goNext();
      else goPrev();
    }
  };

  useEffect(() => {
    if (paused || !hasMultiple) return;
    const timer = window.setInterval(goNext, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, safeIndex, hasMultiple, goNext]);

  if (!activeSlide) return null;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-label="Banner principal de L.A.P.S."
      className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[#05080f] shadow-[0_22px_50px_-14px_rgba(0,0,0,0.65)] ring-1 ring-white/10 sm:rounded-[2rem]"
    >
      {/* Todas las imagenes montadas y precargadas para crossfade instantaneo sin pantalla negra */}
      {slides.map((slide, idx) => {
        const isActive = idx === safeIndex;
        return (
          <motion.img
            key={slide.id}
            src={slide.imageUrl}
            alt={slide.alt || slide.title}
            loading="eager"
            decoding="sync"
            aria-hidden={!isActive}
            initial={false}
            animate={{
              opacity: isActive ? 1 : 0,
              scale: isActive ? 1 : 1.015,
            }}
            transition={{ duration: 0.26, ease: 'easeOut' }}
            style={{ zIndex: isActive ? 10 : 0 }}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center will-change-transform"
          />
        );
      })}

      {/* Controles laterales discretos */}
      {hasMultiple && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Imagen anterior"
            className="absolute left-2 top-1/2 z-20 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/60 text-white shadow-soft backdrop-blur-md transition-all hover:scale-105 hover:bg-white hover:text-[#0c2348] sm:left-5 sm:h-11 sm:w-11"
          >
            <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Siguiente imagen"
            className="absolute right-2 top-1/2 z-20 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/60 text-white shadow-soft backdrop-blur-md transition-all hover:scale-105 hover:bg-white hover:text-[#0c2348] sm:right-5 sm:h-11 sm:w-11"
          >
            <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </>
      )}

      {/* Indicadores minimalistas abajo a la izquierda */}
      {hasMultiple && (
        <div className="absolute bottom-2.5 left-2.5 z-20 flex items-center gap-1 sm:bottom-5 sm:left-5 sm:gap-2">
          {slides.map((slide, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Ver ${slide.title}`}
                className={cn(
                  'relative h-1.5 overflow-hidden rounded-full transition-all duration-300 sm:h-2',
                  active ? 'w-7 bg-white/30 sm:w-10' : 'w-1.5 bg-white/40 hover:bg-white/75 sm:w-2'
                )}
              >
                {active && !paused && (
                  <motion.span
                    key={`dot-${safeIndex}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: SLIDE_INTERVAL_MS / 1000, ease: 'linear' }}
                    className="block h-full origin-left rounded-full bg-white"
                  />
                )}
                {active && paused && (
                  <span className="block h-full w-full rounded-full bg-white" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Boton blanco configurable dentro del banner, abajo a la derecha */}
      {activeSlide.linkHref && activeSlide.linkLabel && (
        <Link
          href={activeSlide.linkHref}
          className="absolute bottom-2.5 right-2.5 z-20 inline-flex items-center rounded-full bg-white px-3 py-1.5 text-[10px] font-bold text-[#05080f] shadow-float transition-transform duration-200 hover:-translate-y-0.5 hover:bg-slate-100 sm:bottom-6 sm:right-6 sm:px-6 sm:py-3 sm:text-sm"
        >
          <span>{activeSlide.linkLabel}</span>
        </Link>
      )}
    </div>
  );
}
