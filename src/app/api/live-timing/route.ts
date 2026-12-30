import { NextResponse } from 'next/server';
import { LEAGUE_CONFIG } from '@/config/league';
import {
  fetchLiveTimingResource,
  type LiveTimingTransport,
} from '@/lib/live-timing-http';
import { readServerStore } from '@/lib/server-store';

export const dynamic = 'force-dynamic';

export interface LiveTimingTrack {
  id: string;
  name: string;
  active: boolean;
}

export interface LiveTimingRecord {
  pos: number;
  driver: string;
  car: string;
  isToday: boolean;
  server: string;
  time: string;
  session: string;
  gap: string;
  laps: string;
  date: string;
}

export interface LiveVehicleRow {
  pos: number;
  driver: string;
  car: string;
  bestLap: string;
  lastLap: string;
  laps: number;
  inPits: boolean;
  lapDist: number;
  lapProgress: number; // 0..1
  sector: number;
}

export interface LiveTelemetryState {
  servers: Array<{ label: string; name: string }>;
  activeServerName: string;
  scoring: {
    trackName: string;
    sessionName: string;
    trackTemp: number | null;
    ambientTemp: number | null;
    activeDrivers: number;
    lapDist: number | null;
    sectorFlags: number[];
    raining: number;
    yellowFlagState: number;
  } | null;
  vehicles: LiveVehicleRow[];
}

interface ParsedTracksData {
  tracks: LiveTimingTrack[];
  activeTrackId: string;
  activeTrackName: string;
  trackLength: string;
  categories: string[];
  records: LiveTimingRecord[];
}

interface CacheEntry<T> {
  value: T;
  fetchedAt: number;
  transport: LiveTimingTransport;
}

const TRACKS_TTL_MS = 60_000; // 60s para récords estáticos
const LIVE_TTL_MS = 15_000; // 15s para telemetría en vivo
const STALE_MAX_AGE_MS = 5 * 60_000; // 5 min fallback si rFactor no responde
const TRACKS_TIMEOUT_MS = 6_000;
const LIVE_TIMEOUT_MS = 4_500;
const MAX_CACHE_ENTRIES = 64;

const tracksCache = new Map<string, CacheEntry<ParsedTracksData>>();
const liveCache = new Map<string, CacheEntry<LiveTelemetryState>>();

const SESSION_NAMES: Record<number, string> = {
  0: 'TestDay',
  1: 'Práctica',
  2: 'Práctica 2',
  3: 'Práctica 3',
  4: 'Práctica 4',
  5: 'Clasificación',
  6: 'Clasificación 2',
  7: 'Clasificación 3',
  8: 'Clasificación 4',
  9: 'Warmup',
  10: 'Carrera',
  11: 'Carrera 2',
  12: 'Carrera 3',
  13: 'Carrera 4',
};

function pruneCache<T>(map: Map<string, CacheEntry<T>>): void {
  if (map.size <= MAX_CACHE_ENTRIES) return;
  const oldestKey = map.keys().next().value;
  if (typeof oldestKey === 'string') {
    map.delete(oldestKey);
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function formatLapSeconds(raw: unknown): string {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0 || num >= 9999) return '—';
  const mins = Math.floor(num / 60);
  const secs = num - mins * 60;
  const secsStr = secs.toFixed(3).padStart(6, '0');
  return mins > 0 ? `${mins}:${secsStr}` : secsStr;
}

function parseTracksHtml(
  html: string,
  requestedTrackId: string | null
): ParsedTracksData {
  const tracks: LiveTimingTrack[] = [];
  const sideNavMatch = /<ul[^>]*class="[^"]*uk-nav-side[^"]*"[^>]*>([\s\S]*?)<\/ul>/i.exec(html);
  if (sideNavMatch) {
    const liRegex = /<li([^>]*)>([\s\S]*?)<\/li>/gi;
    let liMatch: RegExpExecArray | null;
    while ((liMatch = liRegex.exec(sideNavMatch[1])) !== null) {
      const attrs = liMatch[1] || '';
      const inner = liMatch[2] || '';
      const linkMatch = /href="\/tracks\?[^"]*id=(\d+)[^"]*"[^>]*>([\s\S]*?)<\/a>/i.exec(inner);
      if (linkMatch) {
        const id = linkMatch[1];
        const name = stripTags(linkMatch[2]);
        if (name) {
          tracks.push({
            id,
            name,
            active: attrs.includes('uk-active'),
          });
        }
      }
    }
  }

  const activeTrack =
    tracks.find((t) => t.active) ??
    (requestedTrackId ? tracks.find((t) => t.id === requestedTrackId) : undefined) ??
    tracks[0];

  const mainPanelIdx = html.indexOf('uk-width-medium-4-5');
  const mainHtml = mainPanelIdx >= 0 ? html.slice(mainPanelIdx) : html;

  const headingMatch = /<span[^>]*class="[^"]*text_shadow[^"]*"[^>]*>([^<]+)<\/span>/i.exec(mainHtml);
  const activeTrackName = headingMatch ? stripTags(headingMatch[1]) : activeTrack?.name || '';

  const lengthMatch = /<div[^>]*class="[^"]*uk-badge-white[^"]*"[^>]*>([^<]+)<\/div>/i.exec(mainHtml);
  const trackLength = lengthMatch ? stripTags(lengthMatch[1]) : '';

  const categories: string[] = [];
  const dropdownMatch = /<ul[^>]*class="[^"]*uk-nav-dropdown[^"]*"[^>]*>([\s\S]*?)<\/ul>/i.exec(mainHtml);
  if (dropdownMatch) {
    const catRegex = /href="\/tracks\?category=([^"&]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
    let catMatch: RegExpExecArray | null;
    while ((catMatch = catRegex.exec(dropdownMatch[1])) !== null) {
      const label = stripTags(catMatch[2]);
      if (label && !categories.includes(label)) {
        categories.push(label);
      }
    }
  }

  const records: LiveTimingRecord[] = [];
  const tbodyMatch = /<tbody[^>]*>([\s\S]*?)<\/tbody>/i.exec(mainHtml);
  if (tbodyMatch) {
    const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let trMatch: RegExpExecArray | null;
    while ((trMatch = trRegex.exec(tbodyMatch[1])) !== null) {
      const tdRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      const cells: string[] = [];
      let tdMatch: RegExpExecArray | null;
      while ((tdMatch = tdRegex.exec(trMatch[1])) !== null) {
        cells.push(tdMatch[1]);
      }
      if (cells.length < 9) continue;

      const driver = stripTags(cells[0]);
      const rawCarHtml = cells[1];
      const isToday = /uk-badge-danger/i.test(rawCarHtml) && /\btoday\b/i.test(rawCarHtml);
      const car = stripTags(rawCarHtml.replace(/<div[^>]*uk-badge-danger[^>]*>[\s\S]*?<\/div>/gi, ''));
      const server = stripTags(cells[2]);
      const time = stripTags(cells[3]);
      const session = stripTags(cells[4]);
      const gap = stripTags(cells[5]);
      const laps = stripTags(cells[7]);
      const date = stripTags(cells[8]);

      if (!driver || !time) continue;
      records.push({
        pos: records.length + 1,
        driver,
        car,
        isToday,
        server,
        time,
        session,
        gap,
        laps,
        date,
      });
    }
  }

  return {
    tracks,
    activeTrackId: activeTrack?.id ?? requestedTrackId ?? '',
    activeTrackName,
    trackLength,
    categories,
    records,
  };
}

function parseLiveDataJson(
  payload: unknown,
  requestedServerName: string | null
): LiveTelemetryState | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;

  const rawServers = Array.isArray(obj.server_list) ? obj.server_list : [];
  const servers = rawServers
    .map((s) => {
      if (!s || typeof s !== 'object') return null;
      const rec = s as Record<string, unknown>;
      const label = typeof rec.label_name === 'string' ? rec.label_name.trim() : '';
      const name = typeof rec.name === 'string' ? rec.name.trim() : '';
      return label || name ? { label: label || name, name } : null;
    })
    .filter((item): item is { label: string; name: string } => Boolean(item));

  const activeServerName = requestedServerName || servers[0]?.name || '';

  const rawScoring =
    obj.mScoringInfo && typeof obj.mScoringInfo === 'object'
      ? (obj.mScoringInfo as Record<string, unknown>)
      : null;

  const lapDist =
    rawScoring &&
    typeof rawScoring.mLapDist === 'number' &&
    Number.isFinite(rawScoring.mLapDist) &&
    rawScoring.mLapDist > 0
      ? Number(rawScoring.mLapDist)
      : null;

  const scoring = rawScoring
    ? {
        trackName: typeof rawScoring.mTrackName === 'string' ? rawScoring.mTrackName.trim() : '',
        sessionName:
          typeof rawScoring.mSession === 'number'
            ? SESSION_NAMES[rawScoring.mSession] ?? `Sesión ${rawScoring.mSession}`
            : 'Sesión',
        trackTemp:
          typeof rawScoring.mTrackTemp === 'number' && Number.isFinite(rawScoring.mTrackTemp)
            ? Number(rawScoring.mTrackTemp.toFixed(1))
            : null,
        ambientTemp:
          typeof rawScoring.mAmbientTemp === 'number' && Number.isFinite(rawScoring.mAmbientTemp)
            ? Number(rawScoring.mAmbientTemp.toFixed(1))
            : null,
        activeDrivers:
          typeof rawScoring.mNumVehicles === 'number' ? rawScoring.mNumVehicles : 0,
        lapDist,
        sectorFlags: Array.isArray(rawScoring.mSectorFlag)
          ? rawScoring.mSectorFlag.map((f) => Number(f) || 0)
          : [],
        raining:
          typeof rawScoring.mRaining === 'number' && Number.isFinite(rawScoring.mRaining)
            ? Number(rawScoring.mRaining)
            : 0,
        yellowFlagState:
          typeof rawScoring.mYellowFlagState === 'number' &&
          Number.isFinite(rawScoring.mYellowFlagState)
            ? Number(rawScoring.mYellowFlagState)
            : 0,
      }
    : null;

  const rawVehicles = Array.isArray(obj.mVehicles) ? obj.mVehicles : [];
  const vehicles: LiveVehicleRow[] = rawVehicles
    .map((v, idx) => {
      if (!v || typeof v !== 'object') return null;
      const rec = v as Record<string, unknown>;
      const driver =
        typeof rec.mDriverName === 'string' ? rec.mDriverName.trim() : `Piloto ${idx + 1}`;
      const car =
        typeof rec.mVehicleName === 'string'
          ? rec.mVehicleName.trim()
          : typeof rec.mVehicleClass === 'string'
            ? rec.mVehicleClass.trim()
            : '';
      const pos = typeof rec.mPlace === 'number' && rec.mPlace > 0 ? rec.mPlace : idx + 1;
      const laps = typeof rec.mTotalLaps === 'number' ? rec.mTotalLaps : 0;
      const inPits = Boolean(rec.mInPits);
      const vLapDist =
        typeof rec.mLapDist === 'number' && Number.isFinite(rec.mLapDist)
          ? Math.max(0, rec.mLapDist)
          : 0;
      const lapProgress =
        lapDist && lapDist > 0 ? Math.min(1, Math.max(0, vLapDist / lapDist)) : 0;
      const sector = typeof rec.mSector === 'number' ? rec.mSector : 0;
      return {
        pos,
        driver,
        car,
        bestLap: formatLapSeconds(rec.mBestLapTime),
        lastLap: formatLapSeconds(rec.mLastLapTime),
        laps,
        inPits,
        lapDist: vLapDist,
        lapProgress,
        sector,
      };
    })
    .filter((item): item is LiveVehicleRow => Boolean(item))
    .sort((a, b) => a.pos - b.pos);

  return { servers, activeServerName, scoring, vehicles };
}

function getEdgeDefaultCache(): Cache | null {
  try {
    const maybeCaches = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
    return maybeCaches?.default ?? null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const now = Date.now();
  const fetchedAt = new Date(now).toISOString();

  const reqUrl = new URL(request.url);
  const rawTrackId = reqUrl.searchParams.get('trackId');
  const rawCategory = reqUrl.searchParams.get('category');
  const rawServerName = reqUrl.searchParams.get('serverName');

  const safeTrackId = rawTrackId && /^\d+$/.test(rawTrackId) ? rawTrackId : null;
  const safeCategory =
    rawCategory && /^[a-zA-Z0-9 _.-]{1,64}$/.test(rawCategory) ? rawCategory : null;
  const safeServerName =
    rawServerName && /^[a-zA-Z0-9 _.()#-]{1,80}$/.test(rawServerName)
      ? rawServerName
      : null;

  // Intentar servir primero desde Cloudflare Edge Cache API (0 escrituras KV, 0 sockets)
  const edgeCache = getEdgeDefaultCache();
  const edgeCacheKey = new Request(reqUrl.toString(), { method: 'GET' });
  if (edgeCache) {
    try {
      const cachedResp = await edgeCache.match(edgeCacheKey);
      if (cachedResp) {
        const headers = new Headers(cachedResp.headers);
        headers.set('X-Laps-Cache', 'HIT');
        return new Response(cachedResp.body, {
          status: cachedResp.status,
          headers,
        });
      }
    } catch {
      // Continuar con caché en memoria / upstream si Cache API no está disponible
    }
  }

  const store = await readServerStore({ includeRegistrations: false }).catch(() => null);
  const configuredUrl =
    store?.siteContent?.liveTimingUrl?.trim() || LEAGUE_CONFIG.liveTimingUrl;

  let origin: string;
  try {
    const parsedUrl = new URL(configuredUrl);
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new Error('Protocolo inválido');
    }
    origin = parsedUrl.origin;
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: 'URL de Live Timing no válida.',
        sourceUrl: configuredUrl,
        fetchedAt,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const tracksParams = new URLSearchParams();
  if (safeCategory) tracksParams.set('category', safeCategory);
  if (safeTrackId) {
    tracksParams.set('id', safeTrackId);
    tracksParams.set('sort_by', '');
  }
  const tracksQuery = tracksParams.toString();
  const tracksUrl = `${origin}/tracks${tracksQuery ? `?${tracksQuery}` : ''}`;
  const liveUrl = safeServerName
    ? `${origin}/live/get_data?name=${encodeURIComponent(safeServerName)}`
    : `${origin}/live/get_data`;

  const cachedTracks = tracksCache.get(tracksUrl);
  const cachedLive = liveCache.get(liveUrl);

  const tracksFresh = Boolean(cachedTracks && now - cachedTracks.fetchedAt < TRACKS_TTL_MS);
  const liveFresh = Boolean(cachedLive && now - cachedLive.fetchedAt < LIVE_TTL_MS);

  let tracksData: ParsedTracksData | null = tracksFresh ? cachedTracks!.value : null;
  let liveData: LiveTelemetryState | null = liveFresh ? cachedLive!.value : null;
  let cacheStatus: 'HIT' | 'MISS' | 'STALE' = tracksFresh && liveFresh ? 'HIT' : 'MISS';
  let transportUsed: LiveTimingTransport =
    cachedLive?.transport ?? cachedTracks?.transport ?? 'fetch';

  const [tracksResult, liveResult] = await Promise.allSettled([
    tracksFresh
      ? Promise.resolve(null)
      : fetchLiveTimingResource(tracksUrl, {
          accept: 'text/html',
          timeoutMs: TRACKS_TIMEOUT_MS,
        }),
    liveFresh
      ? Promise.resolve(null)
      : fetchLiveTimingResource(liveUrl, {
          accept: 'application/json',
          timeoutMs: LIVE_TIMEOUT_MS,
        }),
  ]);

  if (!tracksFresh && tracksResult.status === 'fulfilled' && tracksResult.value?.ok) {
    tracksData = parseTracksHtml(tracksResult.value.body, safeTrackId);
    transportUsed = tracksResult.value.transport;
    tracksCache.set(tracksUrl, {
      value: tracksData,
      fetchedAt: now,
      transport: tracksResult.value.transport,
    });
    pruneCache(tracksCache);
  } else if (!tracksData && cachedTracks && now - cachedTracks.fetchedAt < STALE_MAX_AGE_MS) {
    tracksData = cachedTracks.value;
    cacheStatus = 'STALE';
    transportUsed = cachedTracks.transport;
  }

  if (!liveFresh && liveResult.status === 'fulfilled' && liveResult.value?.ok) {
    try {
      const json = JSON.parse(liveResult.value.body) as unknown;
      const parsedLive = parseLiveDataJson(json, safeServerName);
      if (parsedLive) {
        liveData = parsedLive;
        transportUsed = liveResult.value.transport;
        liveCache.set(liveUrl, {
          value: parsedLive,
          fetchedAt: now,
          transport: liveResult.value.transport,
        });
        pruneCache(liveCache);
      }
    } catch {
      // Ignorar JSON malformado puntual de rFactor
    }
  } else if (!liveData && cachedLive && now - cachedLive.fetchedAt < STALE_MAX_AGE_MS) {
    liveData = cachedLive.value;
    cacheStatus = 'STALE';
    transportUsed = cachedLive.transport;
  }

  if (!tracksData) {
    return NextResponse.json(
      {
        ok: false,
        error: 'El servidor de Live Timing no respondió en este momento.',
        sourceUrl: configuredUrl,
        fetchedAt,
      },
      {
        headers: {
          'Cache-Control': 'no-store',
          'X-Laps-Cache': cacheStatus,
          'X-Laps-Transport': transportUsed,
        },
      }
    );
  }

  const responsePayload = {
    ok: true,
    fetchedAt,
    sourceUrl: configuredUrl,
    ...tracksData,
    live: liveData,
  };

  const responseHeaders = {
    'Cache-Control': 'public, max-age=10, s-maxage=15, stale-while-revalidate=30',
    'X-Laps-Cache': cacheStatus,
    'X-Laps-Transport': transportUsed,
  };

  const response = NextResponse.json(responsePayload, { headers: responseHeaders });

  if (edgeCache && cacheStatus !== 'STALE') {
    try {
      await edgeCache.put(edgeCacheKey, response.clone());
    } catch {
      // No interrumpir respuesta si el entorno local no soporta cache.put
    }
  }

  return response;
}
