import { NextResponse, type NextRequest } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  LEGACY_DEMO_COOKIE,
  createAdminSessionToken,
  isAdminAuthConfigured,
  verifyAdminCredentials,
} from '@/lib/admin-auth';

const MAX_FAILED_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000; // 15 min

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const failedAttemptsByIp = new Map<string, RateLimitEntry>();

function getClientIp(request: NextRequest): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) return forwarded;
  return 'local';
}

function getRateLimitStatus(ip: string): { blocked: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(ip);
  if (!entry) return { blocked: false, retryAfterSec: 0 };
  if (entry.resetAt <= now) {
    failedAttemptsByIp.delete(ip);
    return { blocked: false, retryAfterSec: 0 };
  }
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    return {
      blocked: true,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { blocked: false, retryAfterSec: 0 };
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const existing = failedAttemptsByIp.get(ip);
  if (!existing || existing.resetAt <= now) {
    failedAttemptsByIp.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    existing.count += 1;
  }
  // Evict expired entries if map grows
  if (failedAttemptsByIp.size > 200) {
    for (const [key, val] of failedAttemptsByIp.entries()) {
      if (val.resetAt <= now) failedAttemptsByIp.delete(key);
    }
  }
}

function isHttpsRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (forwardedProto) return forwardedProto === 'https';
  return request.nextUrl.protocol === 'https:';
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthConfigured())) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Autenticación administrativa no configurada en este entorno. Definí LAPS_ADMIN_EMAIL, LAPS_ADMIN_PASSWORD (min 10 chars) y LAPS_ADMIN_SECRET (min 32 chars).',
      },
      { status: 503 }
    );
  }

  const clientIp = getClientIp(request);
  const limit = getRateLimitStatus(clientIp);
  if (limit.blocked) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Demasiados intentos fallidos. Intentá nuevamente en unos minutos.',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSec) },
      }
    );
  }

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

  if (!email || !password || !(await verifyAdminCredentials(email, password))) {
    recordFailedAttempt(clientIp);
    return NextResponse.json(
      { ok: false, error: 'Correo o contraseña incorrectos.' },
      { status: 401 }
    );
  }

  failedAttemptsByIp.delete(clientIp);

  const token = await createAdminSessionToken(email);
  const response = NextResponse.json({ ok: true, email });

  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
    secure: isHttpsRequest(request),
  });
  response.cookies.set(LEGACY_DEMO_COOKIE, '', {
    path: '/',
    maxAge: 0,
    sameSite: 'lax',
  });

  return response;
}
