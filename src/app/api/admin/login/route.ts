import { NextResponse, type NextRequest } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  LEGACY_DEMO_COOKIE,
  createAdminSessionToken,
  verifyAdminCredentials,
} from '@/lib/admin-auth';

export async function POST(request: NextRequest) {
  let body: { email?: unknown; password?: unknown } = {};
  try {
    body = (await request.json()) as { email?: unknown; password?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Solicitud inválida.' },
      { status: 400 }
    );
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !password || !verifyAdminCredentials(email, password)) {
    return NextResponse.json(
      { ok: false, error: 'Correo o contraseña incorrectos.' },
      { status: 401 }
    );
  }

  const token = await createAdminSessionToken(email);
  const response = NextResponse.json({ ok: true, email });

  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
    secure: request.nextUrl.protocol === 'https:',
  });
  response.cookies.set(LEGACY_DEMO_COOKIE, '', {
    path: '/',
    maxAge: 0,
    sameSite: 'lax',
  });

  return response;
}
