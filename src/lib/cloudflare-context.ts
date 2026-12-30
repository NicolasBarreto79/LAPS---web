import type { LapsCloudflareEnv } from '@/types/cloudflare-env';

/**
 * Retrieves Cloudflare runtime bindings when running inside OpenNext / Workers.
 * Returns null gracefully when running under local Node.js (`next dev`).
 */
export async function getSafeCloudflareEnv(): Promise<LapsCloudflareEnv | null> {
  try {
    const mod = await import('@opennextjs/cloudflare');
    if (typeof mod.getCloudflareContext !== 'function') return null;
    const ctx = await mod.getCloudflareContext({ async: true });
    return (ctx?.env as LapsCloudflareEnv | undefined) ?? null;
  } catch {
    return null;
  }
}

export function getEnvValue(
  cfEnv: LapsCloudflareEnv | null,
  key: keyof LapsCloudflareEnv
): string | undefined {
  const cfValue = cfEnv?.[key];
  if (typeof cfValue === 'string' && cfValue.length > 0) {
    return cfValue;
  }
  const nodeValue = process.env[key as string];
  if (typeof nodeValue === 'string' && nodeValue.length > 0) {
    return nodeValue;
  }
  return undefined;
}
