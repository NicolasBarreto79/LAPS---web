'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { YouTubeBrandIcon } from '@/components/branding/SocialIcons';
import { LEAGUE_CONFIG } from '@/config/league';
import { extractYouTubeVideoId } from '@/lib/utils';

interface FeaturedYouTubeBannerProps {
  youtubeUrl: string;
}

export function FeaturedYouTubeBanner({ youtubeUrl }: FeaturedYouTubeBannerProps) {
  const videoId = extractYouTubeVideoId(youtubeUrl);
  const [playing, setPlaying] = useState(false);
  const [thumbQuality, setThumbQuality] = useState<'maxresdefault' | 'hqdefault'>('maxresdefault');

  useEffect(() => {
    setPlaying(false);
    setThumbQuality('maxresdefault');
  }, [videoId]);

  const thumbUrl = videoId
    ? `https://i.ytimg.com/vi/${videoId}/${thumbQuality}.jpg`
    : '';

  return (
    <motion.div
      whileHover={videoId && playing ? undefined : { y: -4 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[#05080f] shadow-[0_24px_56px_-14px_rgba(0,0,0,0.75)] ring-1 ring-white/10 sm:rounded-[2rem]"
      aria-label="Video destacado de YouTube de L.A.P.S."
    >
      {videoId ? (
        playing ? (
          <iframe
            src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
            title="Transmisión oficial de L.A.P.S. en YouTube"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="h-full w-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label="Reproducir transmisión oficial de L.A.P.S. en YouTube"
            className="group relative block h-full w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#438FCB]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thumbUrl}
              alt="Miniatura de la transmisión oficial de L.A.P.S. en YouTube"
              loading="lazy"
              onLoad={(e) => {
                if (
                  e.currentTarget.naturalWidth <= 120 &&
                  thumbQuality === 'maxresdefault'
                ) {
                  setThumbQuality('hqdefault');
                }
              }}
              onError={() => {
                if (thumbQuality === 'maxresdefault') {
                  setThumbQuality('hqdefault');
                }
              }}
              className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
            />

            {/* Velo sutil para mantener limpia la miniatura HD */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-black/15 transition-colors duration-300 group-hover:bg-black/5"
            />

            {/* Ícono central limpio de reproducción */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="transition-transform duration-300 group-hover:scale-110">
                <YouTubeBrandIcon className="h-11 w-16 drop-shadow-[0_10px_24px_rgba(0,0,0,0.85)] sm:h-16 sm:w-24" />
              </div>
            </div>
          </button>
        )
      ) : (
        <a
          href={LEAGUE_CONFIG.socials.youtubeC2Ams}
          target="_blank"
          rel="noreferrer"
          className="group relative block h-full w-full"
          aria-label="Mirar en YouTube"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/winners/winner-1-nicolas-barreto.jpeg"
            alt="Transmisión L.A.P.S. en YouTube"
            className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
          />

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#05080f]/45 transition-colors duration-300 group-hover:bg-[#05080f]/30"
          />

          <div className="absolute inset-0 flex items-center justify-center">
            <div className="transition-transform duration-300 group-hover:scale-110">
              <YouTubeBrandIcon className="h-11 w-16 drop-shadow-[0_10px_24px_rgba(0,0,0,0.85)] sm:h-16 sm:w-24" />
            </div>
          </div>
        </a>
      )}
    </motion.div>
  );
}
