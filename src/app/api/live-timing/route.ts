import { NextResponse } from 'next/server';
import { LEAGUE_CONFIG } from '@/config/league';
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
}

export interface LiveTelemetryState {
  servers: Array<{ label: string; name: string }>;
  scoring: {
    trackName: string;
    sessionName: string;
    trackTemp: number | null;
    ambientTemp: number | null;
    activeDrivers: number;
  } | null;
  vehicles: LiveVehicleRow[];
}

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

function parseTracksHtml(html: string, requestedTrackId: string | null) {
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

function parseLiveDataJson(payload: unknown): LiveTelemetryState | null {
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

  const rawScoring =
    obj.mScoringInfo && typeof obj.mScoringInfo === 'object'
      ? (obj.mScoringInfo as Record<string, unknown>)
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
      return {
        pos,
        driver,
        car,
        bestLap: formatLapSeconds(rec.mBestLapTime),
        lastLap: formatLapSeconds(rec.mLastLapTime),
        laps,
        inPits,
      };
    })
    .filter((item): item is LiveVehicleRow => Boolean(item))
    .sort((a, b) => a.pos - b.pos);

  return { servers, scoring, vehicles };
}

export async function GET(request: Request) {
  const fetchedAt = new Date().toISOString();
  const store = await readServerStore().catch(() => null);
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
    return NextResponse.json({
      ok: false,
      error: 'URL de Live Timing no válida.',
      sourceUrl: configuredUrl,
      fetchedAt,
    });
  }

  const reqUrl = new URL(request.url);
  const rawTrackId = reqUrl.searchParams.get('trackId');
  const rawCategory = reqUrl.searchParams.get('category');

  const safeTrackId = rawTrackId && /^\d+$/.test(rawTrackId) ? rawTrackId : null;
  const safeCategory =
    rawCategory && /^[a-zA-Z0-9 _.-]{1,64}$/.test(rawCategory) ? rawCategory : null;

  const tracksParams = new URLSearchParams();
  if (safeCategory) tracksParams.set('category', safeCategory);
  if (safeTrackId) {
    tracksParams.set('id', safeTrackId);
    tracksParams.set('sort_by', '');
  }
  const tracksQuery = tracksParams.toString();
  const tracksUrl = `${origin}/tracks${tracksQuery ? `?${tracksQuery}` : ''}`;
  const liveUrl = `${origin}/live/get_data`;

  try {
    const [tracksRes, liveRes] = await Promise.allSettled([
      fetch(tracksUrl, {
        cache: 'no-store',
        signal: AbortSignal.timeout(7000),
        headers: { Accept: 'text/html' },
      }),
      fetch(liveUrl, {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
        headers: { Accept: 'application/json' },
      }),
    ]);

    if (tracksRes.status !== 'fulfilled' || !tracksRes.value.ok) {
      return NextResponse.json({
        ok: false,
        error: 'El servidor de Live Timing no respondió en este momento.',
        sourceUrl: configuredUrl,
        fetchedAt,
      });
    }

    const html = await tracksRes.value.text();
    const parsedTracks = parseTracksHtml(html, safeTrackId);

    let live: LiveTelemetryState | null = null;
    if (liveRes.status === 'fulfilled' && liveRes.value.ok) {
      const json = await liveRes.value.json().catch(() => null);
      live = parseLiveDataJson(json);
    }

    return NextResponse.json({
      ok: true,
      fetchedAt,
      sourceUrl: configuredUrl,
      ...parsedTracks,
      live,
    });
  } catch {
    return NextResponse.json({
      ok: false,
      error: 'No se pudo conectar con el servidor de Live Timing.',
      sourceUrl: configuredUrl,
      fetchedAt,
    });
  }
}
