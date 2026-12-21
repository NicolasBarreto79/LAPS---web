import { Suspense } from 'react';
import { AdminLoginClient } from '@/components/admin/AdminLoginClient';

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-txt-secondary">
          Cargando acceso admin...
        </div>
      }
    >
      <AdminLoginClient />
    </Suspense>
  );
}
