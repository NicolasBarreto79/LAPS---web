'use client';

import { motion } from 'framer-motion';

export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Grilla sutil con mascara radial */}
      <div
        className="telemetry-grid absolute inset-0 opacity-70"
        style={{
          maskImage: 'radial-gradient(ellipse 80% 70% at 50% 25%, black 20%, transparent 80%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 25%, black 20%, transparent 80%)',
        }}
      />

      {/* Orbe principal azul neon */}
      <motion.div
        animate={{
          x: [0, 32, -24, 0],
          y: [0, -18, 22, 0],
          opacity: [0.22, 0.34, 0.2, 0.22],
        }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-32 left-1/4 h-[420px] w-[420px] rounded-full bg-neon/30 blur-[120px] will-change-transform"
      />

      {/* Orbe secundario cobalto */}
      <motion.div
        animate={{
          x: [0, -36, 20, 0],
          y: [0, 24, -18, 0],
          opacity: [0.18, 0.28, 0.16, 0.18],
        }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -right-24 top-12 h-[380px] w-[380px] rounded-full bg-neon-cobalt/35 blur-[120px] will-change-transform"
      />

      {/* Transicion suave inferior sin linea dura */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-base to-transparent" />
    </div>
  );
}
