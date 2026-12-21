import { Suspense } from 'react';
import { InscripcionClient } from '@/components/inscripcion/InscripcionClient';

export default function InscripcionPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-txt-secondary">
          Cargando formulario de inscripción...
        </div>
      }
    >
      <InscripcionClient />
    </Suspense>
  );
}
