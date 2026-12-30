import { getEnvValue, getSafeCloudflareEnv } from './cloudflare-context';

export const ADMIN_SESSION_COOKIE = 'laps_admin_session';
export const LEGACY_DEMO_COOKIE = 'laps_demo_admin';
export const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 días

const DEFAULT_DEV_EMAIL = 'admin@laps.com.ar';
const DEFAULT_DEV_PASSWORD = 'laps2026';
const DEFAULT_DEV_SECRET = 'laps-local-dev-only-secret-do-not-use-in-prod-012345';

const MIN_PROD_PASSWORD_LENGTH = 10;
const MIN_PROD_SECRET_LENGTH = 32;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface AdminConfigStatus {
  configured: boolean;
  email: string;
  password: string;
  secret: string;
  isProductionFallbackDisabled: boolean;
}

async function resolveAdminConfig(): Promise<AdminConfigStatus> {
  const cfEnv = await getSafeCloudflareEnv();
  const rawEmail = getEnvValue(cfEnv, 'LAPS_ADMIN_EMAIL')?.trim().toLowerCase();
  const rawPassword = getEnvValue(cfEnv, 'LAPS_ADMIN_PASSWORD');
  const rawSecret = getEnvValue(cfEnv, 'LAPS_ADMIN_SECRET');
  const allowLocalDefaults = getEnvValue(cfEnv, 'LAPS_ALLOW_LOCAL_DEFAULT_AUTH') === 'true';

  const isProd = process.env.NODE_ENV === 'production';

  if (isProd && !allowLocalDefaults) {
    const valid = Boolean(
      rawEmail &&
        rawPassword &&
        rawPassword.length >= MIN_PROD_PASSWORD_LENGTH &&
        rawSecret &&
        rawSecret.length >= MIN_PROD_SECRET_LENGTH
    );
    return {
      configured: valid,
      email: rawEmail ?? '',
      password: rawPassword ?? '',
      secret: rawSecret ?? '',
      isProductionFallbackDisabled: true,
    };
  }

  return {
    configured: true,
    email: rawEmail || DEFAULT_DEV_EMAIL,
    password: rawPassword || DEFAULT_DEV_PASSWORD,
    secret: rawSecret || DEFAULT_DEV_SECRET,
    isProductionFallbackDisabled: false,
  };
}

export async function isAdminAuthConfigured(): Promise<boolean> {
  const cfg = await resolveAdminConfig();
  return cfg.configured;
}

function timingSafeEqualString(a: string, b: string): boolean {
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}

export async function verifyAdminCredentials(
  email: string,
  password: string
): Promise<boolean> {
  const cfg = await resolveAdminConfig();
  if (!cfg.configured) return false;

  const cleanEmail = email.trim().toLowerCase();
  const emailMatch = timingSafeEqualString(cleanEmail, cfg.email);
  const passMatch = timingSafeEqualString(password, cfg.password);
  return emailMatch && passMatch;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function signHmacHex(payloadB64: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  return bytesToHex(new Uint8Array(sig));
}

interface AdminSessionPayload {
  email: string;
  role: 'admin';
  exp: number;
}

export async function createAdminSessionToken(email: string): Promise<string> {
  const cfg = await resolveAdminConfig();
  if (!cfg.configured) {
    throw new Error('ADMIN_AUTH_NOT_CONFIGURED');
  }

  const payload: AdminSessionPayload = {
    email: email.trim().toLowerCase(),
    role: 'admin',
    exp: Date.now() + ADMIN_SESSION_MAX_AGE_SECONDS * 1000,
  };
  const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const sigHex = await signHmacHex(payloadB64, cfg.secret);
  return `${payloadB64}.${sigHex}`;
}

export async function verifyAdminSessionToken(
  token?: string | null
): Promise<{ email: string; role: 'admin' } | null> {
  if (!token) return null;

  const cfg = await resolveAdminConfig();
  if (!cfg.configured) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigHex] = parts;
  if (!payloadB64 || !sigHex) return null;

  const expectedSig = await signHmacHex(payloadB64, cfg.secret);
  if (!timingSafeEqualString(sigHex, expectedSig)) return null;

  const payloadBytes = base64UrlToBytes(payloadB64);
  if (!payloadBytes) return null;

  try {
    const payload = JSON.parse(decoder.decode(payloadBytes)) as Partial<AdminSessionPayload>;
    if (
      payload.role !== 'admin' ||
      typeof payload.email !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= Date.now()
    ) {
      return null;
    }
    return { email: payload.email, role: 'admin' };
  } catch {
    return null;
  }
}
