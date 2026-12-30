'use client';

import { useEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import gsap from 'gsap';

const HERO_LOGO_SRC = '/images/laps-logo-hero.png';

export function CinematicHero() {
  preload(HERO_LOGO_SRC, { as: 'image', fetchPriority: 'high' });

  const sectionRef = useRef<HTMLElement | null>(null);
  const helmetRef = useRef<HTMLDivElement | null>(null);
  const [helmetBoosted, setHelmetBoosted] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    const helmet = helmetRef.current;
    if (!section || !helmet) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const canHoverFine = window.matchMedia(
      '(hover: hover) and (pointer: fine)'
    ).matches;

    if (!canHoverFine || prefersReducedMotion) {
      return;
    }

    let isVisible = false;
    let lastX: number | null = null;
    let lastTime = 0;
    let settleTimer: number | undefined;

    gsap.set(helmet, {
      opacity: 0,
      scale: 0.75,
      x: 0,
      y: 0,
      rotation: 0,
      transformOrigin: '50% 50%',
    });

    const xTo = gsap.quickTo(helmet, 'x', {
      duration: 0.28,
      ease: 'power3.out',
    });
    const yTo = gsap.quickTo(helmet, 'y', {
      duration: 0.28,
      ease: 'power3.out',
    });
    const rotTo = gsap.quickTo(helmet, 'rotation', {
      duration: 0.24,
      ease: 'power3.out',
    });

    const getOffsetPosition = (e: PointerEvent) => {
      const rect = section.getBoundingClientRect();
      return {
        tx: e.clientX - rect.left + 22,
        ty: e.clientY - rect.top + 22,
      };
    };

    const showHelmet = (e: PointerEvent) => {
      const { tx, ty } = getOffsetPosition(e);
      if (!isVisible) {
        gsap.set(helmet, { x: tx, y: ty, rotation: 0 });
        gsap.to(helmet, {
          opacity: 1,
          scale: 1,
          duration: 0.2,
          ease: 'power2.out',
          overwrite: 'auto',
        });
        isVisible = true;
      }
      lastX = e.clientX;
      lastTime = performance.now();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }

      const { tx, ty } = getOffsetPosition(e);

      if (!isVisible) {
        showHelmet(e);
        return;
      }

      const now = performance.now();
      const dt = Math.max(now - lastTime, 16);
      const dx = lastX !== null ? e.clientX - lastX : 0;
      const velocityX = dx / dt; // px/ms
      const clampedTilt = gsap.utils.clamp(-16, 16, velocityX * 14);

      lastX = e.clientX;
      lastTime = now;

      xTo(tx);
      yTo(ty);
      rotTo(clampedTilt);

      if (settleTimer) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        rotTo(0);
      }, 90);
    };

    const handlePointerLeave = () => {
      isVisible = false;
      lastX = null;
      if (settleTimer) window.clearTimeout(settleTimer);
      gsap.to(helmet, {
        opacity: 0,
        scale: 0.75,
        rotation: 0,
        duration: 0.2,
        ease: 'power2.in',
        overwrite: 'auto',
      });
    };

    section.addEventListener('pointerenter', showHelmet, { passive: true });
    section.addEventListener('pointermove', handlePointerMove, { passive: true });
    section.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    return () => {
      if (settleTimer) window.clearTimeout(settleTimer);
      section.removeEventListener('pointerenter', showHelmet);
      section.removeEventListener('pointermove', handlePointerMove);
      section.removeEventListener('pointerleave', handlePointerLeave);
      gsap.killTweensOf(helmet);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="Presentación oficial L.A.P.S."
      className="relative flex min-h-[100svh] w-full items-center overflow-hidden bg-[#050608] text-[#F2F2F2]"
    >
      {/* Fondo estático radial sutil */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 72% 48%, rgba(67, 143, 203, 0.14) 0%, rgba(16, 18, 22, 0.5) 38%, rgba(5, 6, 8, 1) 74%)',
        }}
      />

      {/* Líneas diagonales y grilla vertical sutiles estáticas */}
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

      {/* Contenedor principal del Hero — 100% visible al instante */}
      <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-10 px-4 pb-16 pt-28 sm:gap-12 sm:px-6 sm:pt-32 lg:grid-cols-12 lg:gap-6 lg:px-8 lg:pb-20 lg:pt-24">
        {/* LADO IZQUIERDO — texto superior, título 2 líneas y botón INSCRIBIRME */}
        <div className="order-2 flex flex-col items-center text-center lg:order-1 lg:col-span-7 lg:items-start lg:text-left">
          <p className="font-hero-kicker flex items-center gap-2.5 text-[clamp(0.7rem,1.1vw,0.9rem)] uppercase tracking-[0.2em] text-[#F2F2F2]/88 lg:tracking-[0.26em]">
            <span
              aria-hidden="true"
              className="hidden h-[2px] w-7 shrink-0 bg-[#438FCB] sm:inline-block"
            />
            <span>LIGA ARGENTINA DE PILOTOS DE SIMULADORES</span>
          </p>

          <h1 className="font-hero-display mt-3.5 uppercase tracking-[-0.01em] sm:mt-4">
            <span className="block py-0.5 text-[clamp(1.9rem,4.55vw,4.55rem)] leading-[0.95] text-[#F2F2F2] lg:whitespace-nowrap">
              <span className="inline-block pr-1 text-[1.12em] text-[#38bdf8] drop-shadow-[0_0_22px_rgba(56,189,248,0.28)]">
                10
              </span>
              AÑOS ININTERRUMPIDOS
            </span>
            <span className="mt-1 block py-0.5 text-[clamp(1.9rem,4.55vw,4.55rem)] leading-[0.95] text-[#38bdf8] lg:whitespace-nowrap">
              DE COMPETENCIAS
            </span>
          </h1>

          <div
            className="mt-7 sm:mt-9"
            style={{ filter: 'drop-shadow(0 12px 26px rgba(56, 189, 248, 0.28))' }}
            onPointerEnter={() => setHelmetBoosted(true)}
            onPointerLeave={() => setHelmetBoosted(false)}
          >
            <Link
              href="/inscripcion"
              className="laps-hero-cta group inline-flex items-center justify-center gap-2.5 px-9 py-3.5 text-sm font-semibold uppercase tracking-[0.14em] text-[#050608] sm:px-11 sm:py-4 sm:text-[15px]"
            >
              <span className="relative z-10">INSCRIBIRME</span>
              <ArrowRight
                aria-hidden="true"
                className="relative z-10 h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>

        {/* LADO DERECHO — Logo original L.A.P.S. con efecto únicamente al pasar el cursor */}
        <div className="order-1 flex justify-center lg:order-2 lg:col-span-5 lg:justify-end">
          <div
            className="group relative w-full max-w-[330px] cursor-pointer sm:max-w-[460px] lg:max-w-[520px] xl:max-w-[560px]"
            onPointerEnter={() => setHelmetBoosted(true)}
            onPointerLeave={() => setHelmetBoosted(false)}
          >
            {/* Resplandor celeste trasero (se intensifica en hover) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[155%] w-[135%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-50 blur-[90px] transition-opacity duration-300 ease-out group-hover:opacity-85"
              style={{
                background:
                  'radial-gradient(circle, rgba(67, 143, 203, 0.45) 0%, rgba(67, 143, 203, 0.14) 46%, rgba(5, 6, 8, 0) 76%)',
              }}
            />

            {/* Logo con escala y leve elevación en hover */}
            <div className="relative aspect-[746/310] w-full transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-[1.035]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={HERO_LOGO_SRC}
                alt="Escudo oficial L.A.P.S. — Liga Argentina de Pilotos de Simuladores"
                fetchPriority="high"
                decoding="sync"
                className="h-full w-full select-none object-contain"
              />

              {/* Destello metálico diagonal recortado a la silueta del logo — solo en hover */}
              <div
                aria-hidden="true"
                className="laps-logo-mask pointer-events-none absolute inset-0 overflow-hidden"
              >
                <div
                  className="absolute inset-0 -translate-x-[130%] mix-blend-screen transition-transform duration-700 ease-out group-hover:translate-x-[130%]"
                  style={{
                    background:
                      'linear-gradient(112deg, transparent 28%, rgba(242, 242, 242, 0.65) 48%, rgba(67, 143, 203, 0.32) 56%, transparent 72%)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Casco de competición SVG que sigue al cursor (solo desktop/mouse, sin reducir movimiento) */}
      <div
        ref={helmetRef}
        data-hero-helmet=""
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-30 h-[42px] w-[42px] opacity-0 will-change-transform"
      >
        {/* Halo celeste detrás del casco */}
        <div
          className={`absolute -inset-3 rounded-full blur-md transition-opacity duration-200 ${
            helmetBoosted ? 'opacity-90' : 'opacity-50'
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(67, 143, 203, 0.55) 0%, rgba(56, 189, 248, 0.18) 55%, rgba(5, 6, 8, 0) 78%)',
          }}
        />
        <svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative h-full w-full"
        >
          {/* Calota principal carbono */}
          <path
            d="M11 36C11 19.8 21.8 10 35.5 10C48.2 10 56 18.8 56 30.5C56 33.8 55.4 36.8 54.4 39.2L52.6 46.8C52 49.4 49.7 51.2 47 51.2H24.5C18.5 51.2 14 48.8 11.8 44.5C11.2 42.1 11 39.2 11 36Z"
            fill="#101216"
            stroke="#666B72"
            strokeWidth="1.6"
          />
          {/* Spoiler trasero sutil */}
          <path
            d="M12.2 28.5L6.5 25.5L9.2 31.8L11.2 33.4"
            fill="#101216"
            stroke="#438FCB"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Franja aerodinámica celeste argentino */}
          <path
            d="M14.8 24.5C20.2 15.8 29.2 12.2 39.2 12.8C45.2 13.2 49.6 15.8 52.3 19.8L45.8 21.6C42 18.8 36.8 17.6 30.5 18.4C24.4 19.2 19.2 21.8 14.8 26.2V24.5Z"
            fill="#438FCB"
          />
          {/* Línea fina blanca sobre la calota */}
          <path
            d="M19.5 19.2C25.5 14.6 33.8 13.2 42.2 14.8"
            stroke="#F2F2F2"
            strokeOpacity="0.6"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          {/* Abertura del visor con borde amarillo competición */}
          <path
            d="M31.2 24.8H54.2C55.1 26.8 55.6 29.2 55.4 32.1C55.2 34.4 54.4 36.5 53.3 38.2H33.5C30.8 38.2 29.2 36.4 29.2 33.8V27.6C29.2 26 30.1 24.8 31.2 24.8Z"
            fill="#050608"
            stroke="#38bdf8"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Reflejo blanco diagonal en el visor */}
          <path
            d="M35.4 27L42.8 27L38.2 36L32.8 36L35.4 27Z"
            fill="#F2F2F2"
            fillOpacity="0.28"
          />
          <path
            d="M45.6 27L48.4 27L44.2 36L41.8 36L45.6 27Z"
            fill="#438FCB"
            fillOpacity="0.4"
          />
          {/* Ventilación / mentonera metálica */}
          <path
            d="M41.5 43.2H50.2M43 46.6H49.2"
            stroke="#666B72"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Tornillo/pivote lateral del visor */}
          <circle cx="28.2" cy="31.5" r="2.2" fill="#438FCB" stroke="#F2F2F2" strokeWidth="0.9" />
          {/* Ribete inferior amarillo sutil */}
          <path
            d="M15.8 48.2C18.5 50 21.5 50.8 25.5 50.8H46.8C48.4 50.8 49.9 50.1 50.9 48.9"
            stroke="#38bdf8"
            strokeOpacity="0.7"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </section>
  );
}
