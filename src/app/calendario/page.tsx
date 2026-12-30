import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CalendarioClient } from '@/components/calendario/CalendarioClient';

export const metadata: Metadata = {
  title: 'Calendario — L.A.P.S.',
  description: 'Calendario oficial de fechas, circuitos y horarios de L.A.P.S.',
};

export default function CalendarioPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-slate-400">
          Cargando calendario...
        </div>
      }
    >
      <CalendarioClient />
    </Suspense>
  );
}
