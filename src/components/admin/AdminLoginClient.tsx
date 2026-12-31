'use client';

import { useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LapsCrest } from '@/components/branding/LapsCrest';
import { PageTransition } from '@/components/motion/PageTransition';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';

export function AdminLoginClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAdminSession } = useLapsStore();
  const nextPath = searchParams.get('next') || '/admin';
  const supabaseEnabled = isSupabaseConfigured();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (supabaseEnabled) {
        const supabase = createSupabaseBrowserClient();
        if (!supabase) {
          setError('Supabase no está configurado en este entorno.');
          return;
        }
        const { error: authError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (authError) {
          setError('Correo o contraseña incorrectos.');
          return;
        }
      } else {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
        };
        if (!res.ok || !payload.ok) {
          setError(payload.error || 'Correo o contraseña incorrectos.');
          return;
        }
      }

      await refreshAdminSession();
      router.push(nextPath);
      router.refresh();
    } catch {
      setError('No se pudo conectar con el servidor. Intentá nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-slate-500/45 bg-[#162033] p-5 text-[#F2F2F2] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.65)] sm:p-8">
        <div className="flex flex-col items-center text-center">
          <LapsCrest size="lg" />
          <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
            Acceso Restringido
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F2F2F2] sm:text-3xl">
            Panel Admin L.A.P.S.
          </h1>
          <p className="mt-2 text-xs text-slate-400">
            Ingresá con tu correo y contraseña de administrador para gestionar campeonatos,
            banners, textos y transferencias.
          </p>
        </div>

        <form onSubmit={handleLogin} className="mt-7 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Correo electrónico
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@laps.com.ar"
              className="w-full rounded-2xl border border-slate-500/60 bg-[#0d1422] px-4 py-3 text-base text-slate-100 placeholder:text-slate-400 focus:border-[#38bdf8] focus:bg-[#10192b] focus:outline-none focus:ring-2 focus:ring-[#38bdf8]/30 sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Contraseña
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-slate-500/60 bg-[#0d1422] px-4 py-3 pr-20 text-base text-slate-100 placeholder:text-slate-400 focus:border-[#38bdf8] focus:bg-[#10192b] focus:outline-none focus:ring-2 focus:ring-[#38bdf8]/30 sm:text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white"
              >
                {showPassword ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-2xl border border-red-400/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-200"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-shimmer inline-flex w-full items-center justify-center rounded-2xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-3 text-sm font-bold text-white shadow-sm transition-transform hover:-translate-y-0.5 disabled:opacity-50"
          >
            <span>{loading ? 'Verificando...' : 'Ingresar al Panel'}</span>
          </button>
        </form>
      </div>
    </PageTransition>
  );
}
