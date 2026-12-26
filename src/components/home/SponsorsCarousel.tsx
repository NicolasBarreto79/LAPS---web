'use client';

import { useState } from 'react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { LEAGUE_CONFIG } from '@/config/league';
import type { SponsorItem } from '@/types/laps';

function buildRepeatedGroup(items: SponsorItem[]): SponsorItem[] {
  if (items.length === 0) return [];
  const targetMin = 8;
  const repeats = Math.max(1, Math.ceil(targetMin / items.length));
  const out: SponsorItem[] = [];
  for (let r = 0; r < repeats; r += 1) {
    items.forEach((item, idx) => {
      out.push({ ...item, id: `${item.id}-r${r}-${idx}` });
    });
  }
  return out;
}

function SponsorGroup({
  items,
  ariaHidden = false,
}: {
  items: SponsorItem[];
  ariaHidden?: boolean;
}) {
  return (
    <div
      aria-hidden={ariaHidden}
      className="flex shrink-0 items-center gap-4 pr-4 sm:gap-5 sm:pr-5"
    >
      {items.map((sponsor) => {
        const card = (
          <div className="flex h-16 w-36 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/95 px-3 py-2 shadow-sm transition-transform duration-200 hover:-translate-y-0.5 sm:h-20 sm:w-44">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={sponsor.imageUrl}
              alt={sponsor.name}
              className="max-h-full max-w-full object-contain"
              loading="lazy"
            />
          </div>
        );

        if (sponsor.href) {
          return (
            <a
              key={sponsor.id}
              href={sponsor.href}
              target="_blank"
              rel="noreferrer"
              tabIndex={ariaHidden ? -1 : 0}
              aria-label={sponsor.name}
              className="shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40 rounded-xl"
            >
              {card}
            </a>
          );
        }

        return <div key={sponsor.id}>{card}</div>;
      })}
    </div>
  );
}

export function SponsorsCarousel() {
  const { data } = useLapsStore();
  const [paused, setPaused] = useState(false);

  const baseSponsors =
    data.sponsors && data.sponsors.length > 0
      ? data.sponsors
      : LEAGUE_CONFIG.sponsors;

  if (baseSponsors.length === 0) return null;

  const trackGroup = buildRepeatedGroup(baseSponsors);

  return (
    <section
      aria-label="Sponsors de la liga"
      className="relative z-10 w-full border-t border-white/[0.08] bg-[#090c12] pt-10 pb-10 sm:pt-14 sm:pb-14"
    >
      <div className="mx-auto max-w-7xl px-4 pb-5 text-center sm:px-6 lg:px-8">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#38bdf8] sm:text-xs">
          Acompañan a L.A.P.S.
        </p>
        <h2 className="mt-1 text-xl font-extrabold tracking-tight text-[#F2F2F2] sm:text-2xl">
          Sponsors de la liga
        </h2>
      </div>

      {/* Carrusel ancho completo de la web */}
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="relative w-full overflow-hidden border-y border-white/[0.08] bg-[#0d111a] py-5 sm:py-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-[#0d111a] via-[#0d111a]/85 to-transparent sm:w-16 md:w-24"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-[#0d111a] via-[#0d111a]/85 to-transparent sm:w-16 md:w-24"
        />

        <div
          className="laps-marquee-track"
          style={{
            animationDuration: '36s',
            animationPlayState: paused ? 'paused' : 'running',
          }}
        >
          <SponsorGroup items={trackGroup} />
          <SponsorGroup items={trackGroup} ariaHidden />
        </div>
      </div>
    </section>
  );
}
