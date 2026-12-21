import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-auth';
import { clearServerStore, readServerStore, writeServerStore } from '@/lib/server-store';
import type { LapsStoreSnapshot } from '@/types/laps';

function hasSupabaseEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key && url.startsWith('http'));
}

async function isAuthorizedAdmin(request: NextRequest): Promise<boolean> {
  const localSession = await verifyAdminSessionToken(
    request.cookies.get(ADMIN_SESSION_COOKIE)?.value
  );
  if (localSession) return true;

  if (hasSupabaseEnv()) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll() {
            // Solo lectura
          },
        },
      }
    );
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return Boolean(user);
  }

  return false;
}

export async function GET() {
  const snapshot = await readServerStore();
  return NextResponse.json(
    { exists: Boolean(snapshot), snapshot },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function PUT(request: NextRequest) {
  if (!(await isAuthorizedAdmin(request))) {
    return NextResponse.json(
      { ok: false, error: 'No autorizado. Iniciá sesión como Admin.' },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'JSON inválido.' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ ok: false, error: 'Datos inválidos.' }, { status: 400 });
  }

  await writeServerStore(body as LapsStoreSnapshot);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  if (!(await isAuthorizedAdmin(request))) {
    return NextResponse.json(
      { ok: false, error: 'No autorizado.' },
      { status: 401 }
    );
  }

  await clearServerStore();
  return NextResponse.json({ ok: true });
}
