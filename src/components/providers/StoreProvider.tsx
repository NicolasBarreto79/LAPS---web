'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchStoreData,
  getSeedSnapshot,
  loadLocalStore,
  resetLocalStore,
  syncLocalStoreToServerIfEmpty,
} from '@/lib/repository';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type { LapsStoreSnapshot } from '@/types/laps';

interface StoreContextValue {
  data: LapsStoreSnapshot;
  isHydrated: boolean;
  isSupabaseMode: boolean;
  isAdmin: boolean;
  adminEmail: string | null;
  refresh: () => Promise<void>;
  refreshAdminSession: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LapsStoreSnapshot>(() => getSeedSnapshot());
  const [isHydrated, setIsHydrated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const supabaseMode = isSupabaseConfigured();

  const refresh = useCallback(async () => {
    const next = await fetchStoreData();
    setData(next);
    setIsHydrated(true);
  }, []);

  const refreshAdminSession = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/session', { cache: 'no-store' });
      if (!res.ok) {
        setIsAdmin(false);
        setAdminEmail(null);
        return;
      }
      const payload = (await res.json()) as {
        authenticated?: boolean;
        email?: string | null;
      };
      const isAuthed = Boolean(payload.authenticated);
      setIsAdmin(isAuthed);
      setAdminEmail(isAuthed ? payload.email ?? null : null);
      if (isAuthed) {
        await syncLocalStoreToServerIfEmpty();
        await refresh();
      }
    } catch {
      setIsAdmin(false);
      setAdminEmail(null);
    }
  }, [refresh]);

  const signOutAdmin = useCallback(async () => {
    if (supabaseMode) {
      const supabase = createSupabaseBrowserClient();
      if (supabase) await supabase.auth.signOut();
    }
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch {
      // Ignorar errores de red al limpiar sesión local
    }
    setIsAdmin(false);
    setAdminEmail(null);
    await refresh();
  }, [supabaseMode, refresh]);

  useEffect(() => {
    void refreshAdminSession();
    if (!supabaseMode) {
      setData(loadLocalStore());
    }
    void refresh();
  }, [refresh, refreshAdminSession, supabaseMode]);

  const resetDemoData = useCallback(() => {
    const fresh = resetLocalStore();
    setData(fresh);
  }, []);

  const value = useMemo(
    () => ({
      data,
      isHydrated,
      isSupabaseMode: supabaseMode,
      isAdmin,
      adminEmail,
      refresh,
      refreshAdminSession,
      signOutAdmin,
      resetDemoData,
    }),
    [
      data,
      isHydrated,
      supabaseMode,
      isAdmin,
      adminEmail,
      refresh,
      refreshAdminSession,
      signOutAdmin,
      resetDemoData,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useLapsStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useLapsStore debe usarse dentro de StoreProvider.');
  }
  return ctx;
}
