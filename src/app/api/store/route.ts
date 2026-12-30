import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-auth';
import {
  clearServerStore,
  getStoreBackendName,
  readServerStore,
  writeServerStore,
} from '@/lib/server-store';
import type { LapsStoreSnapshot } from '@/types/laps';

const MAX_STORE_PAYLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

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

export async function GET(request: NextRequest) {
  const isAdmin = await isAuthorizedAdmin(request);
  const [snapshot, backend] = await Promise.all([
    readServerStore({ includeRegistrations: isAdmin }),
    getStoreBackendName(),
  ]);

  return NextResponse.json(
    { exists: Boolean(snapshot), snapshot },
    {
      headers: {
        'Cache-Control': isAdmin
          ? 'private, no-store'
          : 'public, max-age=15, stale-while-revalidate=60',
        'X-Laps-Store': backend,
      },
    }
  );
}

export async function PUT(request: NextRequest) {
  if (!(await isAuthorizedAdmin(request))) {
    return NextResponse.json(
      { ok: false, error: 'No autorizado. Iniciá sesión como Admin.' },
      { status: 401 }
    );
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_STORE_PAYLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, error: 'El paquete de datos excede el límite permitido (15 MB).' },
      { status: 413 }
    );
  }

  let bodyText: string;
  try {
    bodyText = await request.text();
  } catch {
    return NextResponse.json({ ok: false, error: 'No se pudo leer la solicitud.' }, { status: 400 });
  }

  if (bodyText.length > MAX_STORE_PAYLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, error: 'El paquete de datos excede el límite permitido (15 MB).' },
      { status: 413 }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(bodyText);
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
