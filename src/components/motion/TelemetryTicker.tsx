'use client';

import { useState, type MouseEvent } from 'react';
import Link from 'next/link';
import { useLapsStore } from '@/components/providers/StoreProvider';

interface TickerItem {
  label: string;
  href: string;
  tag: string;
}

const ITEMS: TickerItem[] = [
  { tag: 'EN VIVO', label: 'Temporada 57 en curso · rFactor y Automobilista', href: '/campeonatos' },
  { tag: 'LUNES', label: 'Clase 1 (C1) · 22:00 hs ARG', href: '/campeonatos' },
  { tag: 'MARTES', label: 'Clase 2 (C2) · 22:00 hs ARG', href: '/campeonatos' },
  { tag: 'JUEVES', label: 'Copa Automobilista · 22:00 hs ARG', href: '/campeonatos' },
  { tag: 'REGLA', label: 'Competencia 100% individual por piloto', href: '/campeonatos' },
  { tag: 'CALENDARIO', label: 'Fechas, circuitos y horarios oficiales de cada clase', href: '/calendario' },
  { tag: 'LIVE TIMING', label: 'Tiempos en vivo y récords de pista actualizados', href: '/live-timing' },
  { tag: 'HISTORIAL', label: 'ROC · Silver · Turismo Promocional T1–T56', href: '/estadisticas' },
  { tag: 'PAGO', label: 'Inscripción exclusiva por transferencia bancaria', href: '/inscripcion' },
];

function TickerGroup({
  ariaHidden = false,
  seasonText,
}: {
  ariaHidden?: boolean;
  seasonText: string;
}) {
  const items = ITEMS.map((item, idx) =>
    idx === 0 ? { ...item, label: seasonText || item.label } : item
  );
  return (
    <div
      aria-hidden={ariaHidden}
      className="flex shrink-0 items-center gap-3 pr-3"
    >
      {items.map((item, idx) => (
        <Link
          key={`${item.label}-${idx}`}
          href={item.href}
          tabIndex={ariaHidden ? -1 : 0}
          className="group/pill inline-flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-medium tracking-[0.06em] text-slate-200 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#38bdf8]/45 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8]/40 sm:gap-2.5 sm:px-3.5 sm:py-1.5 sm:text-[11px]"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#38bdf8] transition-transform duration-200 group-hover/pill:scale-125" />
          <span className="rounded-full bg-[#38bdf8]/15 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.08em] text-[#38bdf8] sm:px-2 sm:text-[10px]">
            {item.tag}
          </span>
          <span className="whitespace-nowrap">{item.label}</span>
        </Link>
      ))}
    </div>
  );
}

export function TelemetryTicker() {
  const { data } = useLapsStore();
  const seasonText = data.siteContent.tickerSeasonText;
  const [cursorX, setCursorX] = useState(0);
  const [hovered, setHovered] = useState(false);

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setCursorX(event.clientX - rect.left);
  };

  return (
    <div
      aria-label="Novedades de la liga"
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative w-full overflow-hidden border-y border-white/10 bg-black/45 py-2 backdrop-blur-[2px] sm:py-2.5"
    >
      {/* Haz radial azul seguidor del cursor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: hovered ? 1 : 0,
          background: `radial-gradient(280px circle at ${cursorX}px 50%, rgba(56, 189, 248, 0.14), transparent 72%)`,
        }}
      />

      {/* Degradados laterales */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-[#070a10] via-[#070a10]/85 to-transparent sm:w-14 md:w-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-[#070a10] via-[#070a10]/85 to-transparent sm:w-14 md:w-20"
      />

      {/* Pista en bucle infinito constante (pausa determinista al pasar el cursor) */}
      <div
        className="laps-marquee-track"
        style={{ animationPlayState: hovered ? 'paused' : 'running' }}
      >
        <TickerGroup seasonText={seasonText} />
        <TickerGroup ariaHidden seasonText={seasonText} />
      </div>
    </div>
  );
}
