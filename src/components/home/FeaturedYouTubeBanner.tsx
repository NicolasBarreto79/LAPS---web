'use client';

import { motion } from 'framer-motion';
import { YouTubeBrandIcon } from '@/components/branding/SocialIcons';
import { LEAGUE_CONFIG } from '@/config/league';
import { extractYouTubeVideoId } from '@/lib/utils';

interface FeaturedYouTubeBannerProps {
  youtubeUrl: string;
}

export function FeaturedYouTubeBanner({ youtubeUrl }: FeaturedYouTubeBannerProps) {
  const videoId = extractYouTubeVideoId(youtubeUrl);

  return (
    <motion.div
      whileHover={videoId ? undefined : { y: -4 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[#05080f] shadow-[0_22px_50px_-14px_rgba(15,23,42,0.26)] sm:rounded-[2rem]"
      aria-label="Video destacado de YouTube de L.A.P.S."
    >
      {videoId ? (
        <iframe
          src={`https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`}
          title="Transmisión oficial de L.A.P.S. en YouTube"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          className="h-full w-full"
        />
      ) : (
        <a
          href={LEAGUE_CONFIG.socials.youtubeC2Ams}
          target="_blank"
          rel="noreferrer"
          className="group relative block h-full w-full"
          aria-label="Mirar en YouTube"
        >
          {/* Imagen de fondo panoramica limpia */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/winners/winner-1-nicolas-barreto.jpeg"
            alt="Transmisión L.A.P.S. en YouTube"
            className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
          />

          {/* Velo sutil para destacar el boton de play */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#05080f]/45 transition-colors duration-300 group-hover:bg-[#05080f]/30"
          />

          {/* Boton central oficial de YouTube */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="transition-transform duration-300 group-hover:scale-110">
              <YouTubeBrandIcon className="h-12 w-16 drop-shadow-[0_14px_30px_rgba(0,0,0,0.8)] sm:h-20 sm:w-24" />
            </div>
          </div>

          {/* Badge inferior derecho estilo YouTube */}
          <div className="absolute bottom-3 right-3 inline-flex items-center gap-2 rounded-full bg-[#05080f]/80 px-3 py-1.5 text-[11px] font-semibold text-white shadow-soft backdrop-blur-md sm:bottom-6 sm:right-6 sm:px-4 sm:py-2 sm:text-xs">
            <span>Mirar en</span>
            <YouTubeBrandIcon className="h-4 w-5" />
            <span className="font-bold">YouTube</span>
          </div>
        </a>
      )}
    </motion.div>
  );
}
