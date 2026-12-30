import { SEED_CHAMPIONSHIPS, SEED_ROUNDS } from '@/data/seed-championships';
import { SEED_STANDINGS } from '@/data/seed-standings';
import { SEED_RACE_RESULTS, SEED_SANCTIONS } from '@/data/seed-results';
import { SEED_RACE_SESSIONS } from '@/data/seed-sessions';
import {
  SEED_HISTORICAL_CHAMPIONS,
  SEED_HISTORICAL_DRIVER_STATS,
} from '@/data/seed-history';
import { DEFAULT_SITE_CONTENT, LEAGUE_CONFIG } from '@/config/league';
import { SEED_REGISTRATIONS } from '@/data/seed-registrations';
import { createSupabaseBrowserClient, isSupabaseConfigured } from './supabase/client';
import { uploadTransferReceipt } from './supabase/storage';
import { generateReceiptCode, slugify } from './utils';
import {
  normalizeText,
  type DriverStatMetric,
  type ImportedDriverFields,
} from './history-import';
import type {
  Championship,
  ChampionshipDisplayMode,
  ChampionshipRoundTable,
  CreateRegistrationInput,
  DriverStanding,
  HistoricalChampion,
  HistoricalClass,
  HistoricalDriverStat,
  HomeBannerSlide,
  LapsStoreSnapshot,
  ManualResultEntry,
  RaceClass,
  RaceResultRow,
  RaceSession,
  Registration,
  RegistrationStatus,
  ResultCategory,
  ResultCategoryEntry,
  ResultImageItem,
  ResultRound,
  ResultRoundSession,
  ResultSlotKey,
  Sanction,
  SessionType,
  SiteContentSettings,
  SponsorItem,
  SubLeague,
  UpcomingSeasonCard,
} from '@/types/laps';

const STORAGE_KEY = 'laps_store_v1';

const SESSION_ORDER: Record<SessionType, number> = {
  final_1: 0,
  final_2: 1,
  sprint: 2,
  extra_larga: 3,
};

function sortSessionsNewestFirst(sessions: RaceSession[]): RaceSession[] {
  return [...sessions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

function sortRoundSessions(sessions: ResultRoundSession[]): ResultRoundSession[] {
  return [...sessions].sort((a, b) => {
    const orderDiff = SESSION_ORDER[a.sessionType] - SESSION_ORDER[b.sessionType];
    if (orderDiff !== 0) return orderDiff;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

function sortResultRoundsNewestFirst(rounds: ResultRound[]): ResultRound[] {
  return [...rounds].sort((a, b) => {
    const timeDiff =
      new Date(b.publishedAt ?? b.createdAt).getTime() -
      new Date(a.publishedAt ?? a.createdAt).getTime();
    if (timeDiff !== 0) return timeDiff;
    return b.roundNumber - a.roundNumber;
  });
}

function deriveResultSeasons(rounds: ResultRound[], explicit?: string[]): string[] {
  const set = new Set<string>([LEAGUE_CONFIG.currentSeason.toUpperCase()]);
  if (Array.isArray(explicit)) {
    explicit.forEach((s) => {
      const clean = (s || '').trim().toUpperCase();
      if (clean) set.add(clean);
    });
  }
  rounds.forEach((r) => {
    const clean = (r.seasonCode || '').trim().toUpperCase();
    if (clean) set.add(clean);
  });
  return Array.from(set).sort((a, b) => b.localeCompare(a, 'es', { numeric: true }));
}

function roundHasContent(round: ResultRound): boolean {
  return (
    round.sessions.length > 0 ||
    Boolean(round.sanctionsImageUrl?.trim()) ||
    Boolean(round.sanctionsText?.trim()) ||
    Boolean(round.circuit?.trim())
  );
}

function migrateRaceSessionsToResultRounds(sessions: RaceSession[]): ResultRound[] {
  const map = new Map<string, ResultRound>();

  for (const sess of sortSessionsNewestFirst(sessions)) {
    const effectiveClass: RaceClass =
      sess.category === 'copa_laps' ? 'C2' : sess.raceClass;
    const key = `${sess.seasonCode}__${sess.category}__${effectiveClass}__${sess.roundNumber}`;
    const existing = map.get(key);
    const roundSession: ResultRoundSession = {
      id: sess.id,
      sessionType: sess.sessionType,
      images: structuredClone(sess.images ?? []),
      manualResults: structuredClone(sess.manualResults ?? []),
      createdAt: sess.createdAt,
    };

    if (!existing) {
      map.set(key, {
        id: `rr-${key.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        seasonCode: sess.seasonCode,
        category: sess.category,
        raceClass: effectiveClass,
        roundNumber: clampRound(sess.roundNumber),
        raceDate: sess.raceDate,
        circuit: sess.circuit,
        sanctionsImageUrl: sess.sanctionsImageUrl,
        sanctionsText: sess.sanctionsText,
        isPublished: true,
        publishedAt: sess.createdAt,
        sessions: [roundSession],
        createdAt: sess.createdAt,
      });
    } else {
      existing.sessions.push(roundSession);
      if (new Date(sess.createdAt).getTime() > new Date(existing.createdAt).getTime()) {
        existing.createdAt = sess.createdAt;
        existing.publishedAt = sess.createdAt;
        if (sess.raceDate) existing.raceDate = sess.raceDate;
      }
      if (!existing.circuit && sess.circuit) existing.circuit = sess.circuit;
      if (!existing.sanctionsImageUrl && sess.sanctionsImageUrl) {
        existing.sanctionsImageUrl = sess.sanctionsImageUrl;
      }
      if (!existing.sanctionsText && sess.sanctionsText) {
        existing.sanctionsText = sess.sanctionsText;
      }
    }
  }

  return sortResultRoundsNewestFirst(
    Array.from(map.values()).map((round) => ({
      ...round,
      sessions: sortRoundSessions(round.sessions),
    }))
  );
}

function isValidDisplayMode(value: unknown): value is ChampionshipDisplayMode {
  return value === 'image' || value === 'manual' || value === 'both';
}

const DEFAULT_PUBLISHED_CHAMP_IDS = new Set([
  'champ-t57-c1',
  'champ-t57-c2',
  'champ-ams-copa-2026',
  'champ-t56-c1',
  'champ-t56-c2',
]);

function clampRound(value: number): 1 | 2 | 3 | 4 {
  const n = Math.min(4, Math.max(1, Math.round(value)));
  return n as 1 | 2 | 3 | 4;
}

function hasRoundTableContent(table?: ChampionshipRoundTable): boolean {
  if (!table) return false;
  return Boolean(table.imageUrl?.trim()) || table.manualStandings.length > 0;
}

function hydrateChampionships(
  champs: Championship[],
  standings: DriverStanding[],
  legacyImages: Record<RaceClass, string>,
  legacyRounds: Record<RaceClass, number>,
  legacyModes: Record<RaceClass, ChampionshipDisplayMode>
): Championship[] {
  return champs.map((champ) => {
    const isPublished =
      typeof champ.isPublished === 'boolean'
        ? champ.isPublished
        : champ.status === 'active' || DEFAULT_PUBLISHED_CHAMP_IDS.has(champ.id);

    let roundTables: Partial<Record<1 | 2 | 3 | 4, ChampionshipRoundTable>>;
    if (champ.roundTables && typeof champ.roundTables === 'object') {
      roundTables = champ.roundTables;
    } else if (
      champ.id === 'champ-t57-c1' ||
      champ.id === 'champ-t57-c2' ||
      champ.id === 'champ-ams-copa-2026'
    ) {
      const round = clampRound(legacyRounds[champ.raceClass] ?? 4);
      const classRows = standings
        .filter((s) => s.raceClass === champ.raceClass)
        .sort((a, b) => b.points - a.points || b.wins - a.wins);
      roundTables = {
        [round]: {
          roundNumber: round,
          imageUrl: legacyImages[champ.raceClass] ?? '',
          displayMode: legacyModes[champ.raceClass] ?? 'image',
          manualStandings: structuredClone(classRows),
          isPublished: true,
          updatedAt: champ.publishedAt ?? '2026-12-16T01:00:00-03:00',
        },
      };
    } else if (champ.id === 'champ-t56-c1' || champ.id === 'champ-t56-c2') {
      const classRows = standings
        .filter((s) => s.raceClass === champ.raceClass)
        .slice(0, 6)
        .sort((a, b) => b.points - a.points || b.wins - a.wins);
      roundTables = {
        4: {
          roundNumber: 4,
          imageUrl: '',
          displayMode: 'manual',
          manualStandings: structuredClone(classRows),
          isPublished: true,
          updatedAt: '2026-09-23T01:00:00-03:00',
        },
      };
    } else {
      roundTables = {};
    }

    return {
      ...champ,
      isPublished,
      publishedAt: champ.publishedAt ?? (isPublished ? champ.startDate : undefined),
      registrationOpen:
        typeof champ.registrationOpen === 'boolean'
          ? champ.registrationOpen
          : champ.status === 'active' && isPublished,
      roundTables,
    };
  });
}

function mergeSiteContent(
  saved?: Partial<SiteContentSettings>
): SiteContentSettings {
  if (!saved || typeof saved !== 'object') {
    return { ...DEFAULT_SITE_CONTENT };
  }
  const merged = { ...DEFAULT_SITE_CONTENT };
  (Object.keys(DEFAULT_SITE_CONTENT) as Array<keyof SiteContentSettings>).forEach(
    (key) => {
      if (typeof saved[key] === 'string') {
        merged[key] = saved[key];
      }
    }
  );
  return merged;
}

export function getSeedSnapshot(): LapsStoreSnapshot {
  const championshipTableImages = { ...LEAGUE_CONFIG.championshipTableImages };
  const championshipTableRounds = { ...LEAGUE_CONFIG.championshipTableRounds };
  const championshipDisplayMode = { ...LEAGUE_CONFIG.championshipDisplayMode };
  const standings = structuredClone(SEED_STANDINGS);
  const raceSessions = sortSessionsNewestFirst(structuredClone(SEED_RACE_SESSIONS));
  const resultRounds = migrateRaceSessionsToResultRounds(raceSessions);
  return {
    championships: hydrateChampionships(
      structuredClone(SEED_CHAMPIONSHIPS),
      standings,
      championshipTableImages,
      championshipTableRounds,
      championshipDisplayMode
    ),
    standings,
    rounds: structuredClone(SEED_ROUNDS),
    raceResults: structuredClone(SEED_RACE_RESULTS),
    sanctions: structuredClone(SEED_SANCTIONS),
    historicalChampions: structuredClone(SEED_HISTORICAL_CHAMPIONS),
    historicalDriverStats: structuredClone(SEED_HISTORICAL_DRIVER_STATS),
    registrations: structuredClone(SEED_REGISTRATIONS),
    featuredYoutubeUrl: LEAGUE_CONFIG.featuredYoutubeUrl,
    championshipTableImages,
    championshipTableRounds,
    championshipDisplayMode,
    resultSlots: structuredClone(LEAGUE_CONFIG.resultSlots),
    raceSessions,
    resultRounds,
    resultSeasons: deriveResultSeasons(resultRounds),
    homeBanners: structuredClone(LEAGUE_CONFIG.homeBanners),
    sponsors: structuredClone(LEAGUE_CONFIG.sponsors),
    upcomingSeasons: structuredClone(LEAGUE_CONFIG.upcomingSeasons),
    siteContent: { ...DEFAULT_SITE_CONTENT },
  };
}

type ServerSyncResult = { ok: boolean; error?: string };

let memoryStoreCache: LapsStoreSnapshot | null = null;
let lastServerSyncResult: ServerSyncResult = { ok: true };
let pendingServerSync: Promise<ServerSyncResult> | null = null;

function syncSnapshotToServer(snapshot: LapsStoreSnapshot): Promise<ServerSyncResult> {
  if (typeof window === 'undefined' || isSupabaseConfigured()) {
    const res: ServerSyncResult = { ok: true };
    lastServerSyncResult = res;
    return Promise.resolve(res);
  }
  const job = fetch('/api/store', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(snapshot),
  })
    .then(async (res): Promise<ServerSyncResult> => {
      if (res.ok) return { ok: true };
      let errorMsg = `No se pudo guardar en el servidor (HTTP ${res.status}).`;
      try {
        const payload = (await res.json()) as { error?: string };
        if (payload?.error) errorMsg = payload.error;
      } catch {
        // Usar mensaje HTTP por defecto
      }
      return { ok: false, error: errorMsg };
    })
    .catch((): ServerSyncResult => ({
      ok: false,
      error: 'Error de conexión al guardar en el servidor.',
    }))
    .then((result) => {
      lastServerSyncResult = result;
      return result;
    })
    .finally(() => {
      if (pendingServerSync === job) pendingServerSync = null;
    });
  pendingServerSync = job;
  return job;
}

export async function waitForServerSync(): Promise<ServerSyncResult> {
  if (pendingServerSync) {
    return pendingServerSync;
  }
  return lastServerSyncResult;
}

export async function syncLocalStoreToServerIfEmpty(): Promise<void> {
  if (typeof window === 'undefined' || isSupabaseConfigured()) return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const res = await fetch('/api/store', { cache: 'no-store' });
    if (!res.ok) return;
    const payload = (await res.json()) as { exists?: boolean };
    if (payload.exists) return;
    const parsed = JSON.parse(raw) as Partial<LapsStoreSnapshot>;
    const hydrated = hydrateStoreSnapshot(parsed);
    await fetch('/api/store', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(hydrated),
    });
  } catch {
    // Ignorar errores de sincronización inicial silenciosa
  }
}

export function hydrateStoreSnapshot(parsed: Partial<LapsStoreSnapshot>): LapsStoreSnapshot {
  const seed = getSeedSnapshot();
  const resolvedStandings = Array.isArray(parsed.standings)
    ? parsed.standings
    : seed.standings;
  const resolvedImages: Record<RaceClass, string> = {
    C1:
      typeof parsed.championshipTableImages?.C1 === 'string' &&
      parsed.championshipTableImages.C1 !== '/images/campeonatos/clase-1.png'
        ? parsed.championshipTableImages.C1
        : seed.championshipTableImages.C1,
    C2:
      typeof parsed.championshipTableImages?.C2 === 'string' &&
      parsed.championshipTableImages.C2 !== '/images/campeonatos/clase-2.png'
        ? parsed.championshipTableImages.C2
        : seed.championshipTableImages.C2,
    Automobilista:
      typeof parsed.championshipTableImages?.Automobilista === 'string'
        ? parsed.championshipTableImages.Automobilista
        : seed.championshipTableImages.Automobilista,
  };
  const resolvedRounds: Record<RaceClass, number> = {
    C1:
      typeof parsed.championshipTableRounds?.C1 === 'number'
        ? parsed.championshipTableRounds.C1
        : seed.championshipTableRounds.C1,
    C2:
      typeof parsed.championshipTableRounds?.C2 === 'number'
        ? parsed.championshipTableRounds.C2
        : seed.championshipTableRounds.C2,
    Automobilista:
      typeof parsed.championshipTableRounds?.Automobilista === 'number'
        ? parsed.championshipTableRounds.Automobilista
        : seed.championshipTableRounds.Automobilista,
  };
  const resolvedModes: Record<RaceClass, ChampionshipDisplayMode> = {
    C1: isValidDisplayMode(parsed.championshipDisplayMode?.C1)
      ? parsed.championshipDisplayMode.C1
      : seed.championshipDisplayMode.C1,
    C2: isValidDisplayMode(parsed.championshipDisplayMode?.C2)
      ? parsed.championshipDisplayMode.C2
      : seed.championshipDisplayMode.C2,
    Automobilista: isValidDisplayMode(parsed.championshipDisplayMode?.Automobilista)
      ? parsed.championshipDisplayMode.Automobilista
      : seed.championshipDisplayMode.Automobilista,
  };
  const rawChamps = Array.isArray(parsed.championships)
    ? parsed.championships
    : seed.championships;
  const resolvedRaceSessions = Array.isArray(parsed.raceSessions)
    ? sortSessionsNewestFirst(parsed.raceSessions)
    : seed.raceSessions;
  const resolvedResultRounds = Array.isArray(parsed.resultRounds)
    ? sortResultRoundsNewestFirst(
        parsed.resultRounds.map((round) => ({
          ...round,
          isPublished:
            typeof round.isPublished === 'boolean' ? round.isPublished : true,
          sessions: Array.isArray(round.sessions)
            ? sortRoundSessions(round.sessions)
            : [],
        }))
      )
    : migrateRaceSessionsToResultRounds(resolvedRaceSessions);
  const resolvedResultSeasons = deriveResultSeasons(
    resolvedResultRounds,
    parsed.resultSeasons
  );
  const resolvedHomeBanners =
    Array.isArray(parsed.homeBanners) && parsed.homeBanners.length > 0
      ? parsed.homeBanners
      : structuredClone(LEAGUE_CONFIG.homeBanners);
  const resolvedSponsors =
    Array.isArray(parsed.sponsors) && parsed.sponsors.length > 0
      ? parsed.sponsors
      : structuredClone(LEAGUE_CONFIG.sponsors);
  const resolvedSiteContent = mergeSiteContent(parsed.siteContent);

  return {
    championships: hydrateChampionships(
      rawChamps,
      resolvedStandings,
      resolvedImages,
      resolvedRounds,
      resolvedModes
    ),
    standings: resolvedStandings,
    rounds: Array.isArray(parsed.rounds) ? parsed.rounds : seed.rounds,
    raceResults: Array.isArray(parsed.raceResults) ? parsed.raceResults : seed.raceResults,
    sanctions: Array.isArray(parsed.sanctions) ? parsed.sanctions : seed.sanctions,
    historicalChampions: Array.isArray(parsed.historicalChampions)
      ? parsed.historicalChampions
      : seed.historicalChampions,
    historicalDriverStats: Array.isArray(parsed.historicalDriverStats)
      ? parsed.historicalDriverStats.map((d) => {
          const appearancesC1 = Number(d.appearancesC1 ?? 0) || 0;
          const appearancesC2 = Number(d.appearancesC2 ?? 0) || 0;
          const appearancesAms = Number(d.appearancesAms ?? 0) || 0;
          const computedTotal = appearancesC1 + appearancesC2 + appearancesAms;
          return {
            ...d,
            appearancesC1,
            appearancesC2,
            appearancesAms,
            totalAppearances:
              typeof d.totalAppearances === 'number' && d.totalAppearances > 0
                ? d.totalAppearances
                : computedTotal,
          };
        })
      : seed.historicalDriverStats,
    registrations: Array.isArray(parsed.registrations) ? parsed.registrations : seed.registrations,
    featuredYoutubeUrl:
      typeof parsed.featuredYoutubeUrl === 'string' && parsed.featuredYoutubeUrl.trim()
        ? parsed.featuredYoutubeUrl
        : seed.featuredYoutubeUrl,
    championshipTableImages: resolvedImages,
    championshipTableRounds: resolvedRounds,
    championshipDisplayMode: resolvedModes,
    resultSlots: (Object.keys(seed.resultSlots) as ResultSlotKey[]).reduce(
      (acc, key) => {
        const saved = parsed.resultSlots?.[key];
        const def = seed.resultSlots[key];
        acc[key] = {
          images:
            Array.isArray(saved?.images) && saved.images.length > 0
              ? saved.images
              : structuredClone(def.images),
          roundNumber:
            typeof saved?.roundNumber === 'number' &&
            saved.roundNumber >= 1 &&
            saved.roundNumber <= LEAGUE_CONFIG.totalSeasonRounds
              ? saved.roundNumber
              : def.roundNumber,
          raceDate:
            typeof saved?.raceDate === 'string' ? saved.raceDate : def.raceDate,
          sanctionsImageUrl:
            typeof saved?.sanctionsImageUrl === 'string' &&
            saved.sanctionsImageUrl.trim()
              ? saved.sanctionsImageUrl
              : def.sanctionsImageUrl,
          sanctionsText:
            typeof saved?.sanctionsText === 'string'
              ? saved.sanctionsText
              : def.sanctionsText,
        };
        return acc;
      },
      {} as Record<ResultSlotKey, ResultCategoryEntry>
    ),
    raceSessions: resolvedRaceSessions,
    resultRounds: resolvedResultRounds,
    resultSeasons: resolvedResultSeasons,
    homeBanners: resolvedHomeBanners,
    sponsors: resolvedSponsors,
    upcomingSeasons: Array.isArray(parsed.upcomingSeasons)
      ? parsed.upcomingSeasons
      : structuredClone(LEAGUE_CONFIG.upcomingSeasons),
    siteContent: resolvedSiteContent,
  };
}

export function loadLocalStore(): LapsStoreSnapshot {
  if (typeof window === 'undefined') return getSeedSnapshot();
  if (memoryStoreCache) {
    return structuredClone(memoryStoreCache);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = getSeedSnapshot();
      memoryStoreCache = seed;
      return structuredClone(seed);
    }
    const parsed = JSON.parse(raw) as Partial<LapsStoreSnapshot>;
    const hydrated = hydrateStoreSnapshot(parsed);
    memoryStoreCache = hydrated;
    return structuredClone(hydrated);
  } catch {
    const seed = getSeedSnapshot();
    memoryStoreCache = seed;
    return structuredClone(seed);
  }
}

export function saveLocalStore(snapshot: LapsStoreSnapshot): boolean {
  if (typeof window === 'undefined') return false;
  memoryStoreCache = structuredClone(snapshot);
  let localSaved = false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    localSaved = true;
  } catch {
    // Si el almacenamiento local está lleno (ej. imagen grande), igual mantenemos memoryStoreCache y sincronizamos al servidor
    localSaved = false;
  }
  void syncSnapshotToServer(snapshot);
  return localSaved || !isSupabaseConfigured();
}

export function resetLocalStore(): LapsStoreSnapshot {
  const fresh = getSeedSnapshot();
  if (typeof window !== 'undefined') {
    memoryStoreCache = structuredClone(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignorar si excede cuota
    }
    if (!isSupabaseConfigured()) {
      void fetch('/api/store', { method: 'DELETE' }).catch(() => undefined);
    }
  }
  return fresh;
}

export async function fetchStoreData(): Promise<LapsStoreSnapshot> {
  if (!isSupabaseConfigured()) {
    if (typeof window !== 'undefined') {
      if (pendingServerSync) {
        await pendingServerSync;
      }
      try {
        const res = await fetch('/api/store', { cache: 'no-store' });
        if (res.ok) {
          const payload = (await res.json()) as {
            exists?: boolean;
            snapshot?: Partial<LapsStoreSnapshot> | null;
          };
          if (payload.exists && payload.snapshot) {
            const hydrated = hydrateStoreSnapshot(payload.snapshot);
            memoryStoreCache = hydrated;
            try {
              window.localStorage.setItem(STORAGE_KEY, JSON.stringify(hydrated));
            } catch {
              // Si el navegador excede cuota de localStorage, igual devolvemos el snapshot del servidor y queda en memoryStoreCache
            }
            return hydrated;
          }
          // Si el servidor aún no tiene datos, usar snapshot local solo en memoria sin auto-subir como usuario anónimo
          const raw = window.localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const localHydrated = hydrateStoreSnapshot(
              JSON.parse(raw) as Partial<LapsStoreSnapshot>
            );
            memoryStoreCache = localHydrated;
            return localHydrated;
          }
        }
      } catch {
        // Fallback a memoria/localStorage si el endpoint no responde
      }
    }
    return loadLocalStore();
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) return loadLocalStore();

  try {
    const [
      champsRes,
      standingsRes,
      roundsRes,
      resultsRes,
      sanctionsRes,
      histChampRes,
      histStatsRes,
      regsRes,
    ] = await Promise.all([
      supabase.from('championships').select('*').order('start_date', { ascending: false }),
      supabase.from('standings').select('*').order('points', { ascending: false }),
      supabase.from('rounds').select('*').order('race_date', { ascending: false }),
      supabase.from('race_results').select('*').order('position', { ascending: true }),
      supabase.from('sanctions').select('*').order('created_at', { ascending: false }),
      supabase
        .from('historical_champions')
        .select('*')
        .order('season_number', { ascending: false }),
      supabase
        .from('historical_driver_stats')
        .select('*')
        .order('total_wins', { ascending: false }),
      supabase.from('registrations').select('*').order('created_at', { ascending: false }),
    ]);

    const fallback = getSeedSnapshot();

    const championships: Championship[] =
      champsRes.data && champsRes.data.length > 0
        ? champsRes.data.map((c) => ({
            id: c.id,
            slug: c.slug,
            name: c.name,
            seasonCode: c.season_code,
            simulator: c.simulator,
            raceClass: c.race_class,
            status: c.status,
            raceDay: c.race_day,
            startDate: c.start_date,
            endDate: c.end_date,
            totalRounds: c.total_rounds,
            entryFeeArs: c.entry_fee_ars,
            maxDrivers: c.max_drivers,
            description: c.description || '',
            rulesSummary: Array.isArray(c.rules_summary) ? c.rules_summary : [],
          }))
        : fallback.championships;

    const champNameMap = new Map(championships.map((c) => [c.id, c.name]));
    const localState = loadLocalStore();
    const standingsData: DriverStanding[] =
      standingsRes.data && standingsRes.data.length > 0
        ? standingsRes.data.map((s) => ({
            id: s.id,
            championshipId: s.championship_id,
            raceClass: s.race_class,
            subLeague: s.sub_league ?? undefined,
            pilotName: s.pilot_name,
            carModel: s.car_model,
            carNumber: s.car_number,
            points: Number(s.points),
            wins: s.wins,
            podiums: s.podiums,
            fastestLaps: s.fastest_laps,
            racesStarted: s.races_started,
          }))
        : fallback.standings;

    return {
      championships: hydrateChampionships(
        championships,
        standingsData,
        localState.championshipTableImages,
        localState.championshipTableRounds,
        localState.championshipDisplayMode
      ),
      standings: standingsData,
      rounds:
        roundsRes.data && roundsRes.data.length > 0
          ? roundsRes.data.map((r) => ({
              id: r.id,
              championshipId: r.championship_id,
              roundNumber: r.round_number,
              name: r.name,
              circuit: r.circuit,
              raceClass: r.race_class,
              simulator: r.simulator,
              raceDate: r.race_date,
              status: r.status,
              fastestLapPilot: r.fastest_lap_pilot ?? undefined,
              fastestLapTime: r.fastest_lap_time ?? undefined,
              fastestLapNumber: r.fastest_lap_number ?? undefined,
              notes: r.notes ?? undefined,
            }))
          : fallback.rounds,
      raceResults:
        resultsRes.data && resultsRes.data.length > 0
          ? resultsRes.data.map((rr) => ({
              id: rr.id,
              roundId: rr.round_id,
              position: rr.position,
              pilotName: rr.pilot_name,
              carModel: rr.car_model,
              carNumber: rr.car_number,
              laps: rr.laps,
              totalTimeOrGap: rr.total_time_or_gap,
              bestLap: rr.best_lap,
              points: Number(rr.points),
              isFastestLap: Boolean(rr.is_fastest_lap),
              hasPenalty: Boolean(rr.has_penalty),
            }))
          : fallback.raceResults,
      sanctions:
        sanctionsRes.data && sanctionsRes.data.length > 0
          ? sanctionsRes.data.map((sa) => ({
              id: sa.id,
              roundId: sa.round_id,
              pilotName: sa.pilot_name,
              carNumber: sa.car_number,
              sanctionType: sa.sanction_type,
              penaltyDetail: sa.penalty_detail,
              reason: sa.reason,
              createdAt: sa.created_at,
            }))
          : fallback.sanctions,
      historicalChampions:
        histChampRes.data && !histChampRes.error
          ? histChampRes.data.map((hc) => ({
              id: hc.id,
              raceClass: hc.race_class,
              league: hc.league,
              seasonNumber: hc.season_number,
              seasonLabel: hc.season_label,
              year: hc.year,
              championName: hc.champion_name,
              runnerUpName: hc.runner_up_name,
              thirdPlaceName: hc.third_place_name ?? undefined,
              notes: hc.notes ?? undefined,
            }))
          : fallback.historicalChampions,
      historicalDriverStats:
        histStatsRes.data && !histStatsRes.error
          ? histStatsRes.data.map((ds) => ({
              id: ds.id,
              pilotName: ds.pilot_name,
              winsC1: ds.wins_c1,
              winsC2: ds.wins_c2,
              winsAms: ds.wins_ams,
              totalWins: ds.total_wins,
              titlesTp: ds.titles_tp,
              titlesRoc: ds.titles_roc,
              titlesSilver: ds.titles_silver,
              totalTitles: ds.total_titles,
              appearancesC1: Number(ds.appearances_c1 ?? 0),
              appearancesC2: Number(ds.appearances_c2 ?? 0),
              appearancesAms: Number(ds.appearances_ams ?? 0),
              totalAppearances: Number(
                ds.total_appearances ??
                  (Number(ds.appearances_c1 ?? 0) +
                    Number(ds.appearances_c2 ?? 0) +
                    Number(ds.appearances_ams ?? 0))
              ),
              activeSinceSeason: ds.active_since_season,
            }))
          : fallback.historicalDriverStats,
      registrations:
        regsRes.data && !regsRes.error
          ? regsRes.data.map((reg) => ({
              id: reg.id,
              receiptCode: reg.receipt_code,
              championshipId: reg.championship_id,
              championshipName: champNameMap.get(reg.championship_id) ?? 'Campeonato L.A.P.S.',
              pilotName: reg.pilot_name,
              email: reg.email,
              whatsapp: reg.whatsapp,
              simulator: reg.simulator,
              raceClass: reg.race_class,
              carModel: reg.car_model,
              carNumber: reg.car_number,
              amountArs: reg.amount_ars,
              paymentMethod: 'transfer',
              transferReference: reg.transfer_reference ?? '',
              receiptUrl: reg.receipt_url ?? null,
              status: reg.status,
              adminNotes: reg.admin_notes ?? '',
              createdAt: reg.created_at,
              reviewedAt: reg.reviewed_at ?? undefined,
            }))
          : [],
      featuredYoutubeUrl: LEAGUE_CONFIG.featuredYoutubeUrl || loadLocalStore().featuredYoutubeUrl,
      championshipTableImages: loadLocalStore().championshipTableImages,
      championshipTableRounds: loadLocalStore().championshipTableRounds,
      championshipDisplayMode: loadLocalStore().championshipDisplayMode,
      resultSlots: localState.resultSlots,
      raceSessions: localState.raceSessions,
      resultRounds: localState.resultRounds,
      resultSeasons: localState.resultSeasons,
      homeBanners: localState.homeBanners,
      sponsors: localState.sponsors,
      upcomingSeasons: localState.upcomingSeasons,
      siteContent: localState.siteContent,
    };
  } catch {
    return loadLocalStore();
  }
}

export interface TemplateDeliveryResult {
  sent: boolean;
  mode: 'email' | 'local_fallback' | 'email_error' | 'skipped';
  templateUrl?: string;
  message?: string;
}

export async function submitRegistration(
  input: CreateRegistrationInput,
  seasonCode?: string
): Promise<{
  registration: Registration;
  warning?: string;
  templateDelivery?: TemplateDeliveryResult;
}> {
  const receiptCode = generateReceiptCode(seasonCode);
  let receiptUrl: string | null = null;
  let receiptFileName: string | undefined;
  let warning: string | undefined;

  if (input.receiptFile) {
    const upload = await uploadTransferReceipt(input.receiptFile, receiptCode);
    receiptUrl = upload.receiptUrl;
    receiptFileName = upload.receiptFileName;
    if (upload.error) warning = upload.error;
  }

  const registration: Registration = {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `reg-${Date.now()}`,
    receiptCode,
    championshipId: input.championshipId,
    championshipName: input.championshipName,
    pilotName: input.pilotName.trim(),
    email: input.email.trim(),
    whatsapp: input.whatsapp.trim(),
    simulator: input.simulator,
    raceClass: input.raceClass,
    carModel: (input.carModel ?? '').trim(),
    carNumber:
      typeof input.carNumber === 'number' && input.carNumber > 0
        ? Math.round(input.carNumber)
        : 0,
    skinChoice: input.skinChoice,
    templatesEmailSent: false,
    amountArs: input.amountArs,
    paymentMethod: 'transfer',
    transferReference: input.transferReference.trim(),
    receiptUrl,
    receiptFileName,
    status: 'pending_review',
    adminNotes: '',
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const { error } = await supabase.from('registrations').insert({
        receipt_code: registration.receiptCode,
        championship_id: registration.championshipId,
        pilot_name: registration.pilotName,
        email: registration.email,
        whatsapp: registration.whatsapp,
        simulator: registration.simulator,
        race_class: registration.raceClass,
        car_model: registration.carModel,
        car_number: registration.carNumber,
        amount_ars: registration.amountArs,
        payment_method: 'transfer',
        transfer_reference: registration.transferReference,
        receipt_url: registration.receiptUrl,
        status: 'pending_review',
      });
      if (error) {
        warning = `Guardado localmente (Supabase devolvió: ${error.message}).`;
        const store = loadLocalStore();
        store.registrations = [registration, ...store.registrations];
        saveLocalStore(store);
      }
    }
  } else {
    const store = loadLocalStore();
    store.registrations = [registration, ...store.registrations];
    saveLocalStore(store);
    if (typeof window !== 'undefined') {
      try {
        const regRes = await fetch('/api/store/registration', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(registration),
        });
        if (!regRes.ok) {
          warning = `No se pudo sincronizar la inscripción en el servidor (HTTP ${regRes.status}).`;
        }
      } catch {
        warning = 'No se pudo conectar con el servidor para guardar la inscripción.';
      }
    }
  }

  let templateDelivery: TemplateDeliveryResult | undefined;
  if (input.skinChoice === 'custom_skin' && typeof window !== 'undefined') {
    const storeNow = loadLocalStore();
    const templateUrl =
      input.simulator === 'Automobilista'
        ? storeNow.siteContent.skinTemplatesAmsUrl
        : storeNow.siteContent.skinTemplatesRfactorUrl;
    try {
      const res = await fetch('/api/registrations/send-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: registration.email,
          pilotName: registration.pilotName,
          receiptCode: registration.receiptCode,
          simulator: registration.simulator,
          raceClass: registration.raceClass,
          championshipName: registration.championshipName,
        }),
      });
      const payload = (await res.json()) as TemplateDeliveryResult;
      templateDelivery = { ...payload, templateUrl: payload.templateUrl || templateUrl };
      registration.templatesEmailSent = Boolean(payload.sent);
    } catch {
      templateDelivery = {
        sent: false,
        mode: 'email_error',
        templateUrl,
        message: 'No se pudo conectar para enviar el correo con templates.',
      };
    }
  }

  return { registration, warning, templateDelivery };
}

export async function updateRegistrationStatus(
  id: string,
  status: RegistrationStatus,
  adminNotes: string
): Promise<void> {
  const reviewedAt = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase
        .from('registrations')
        .update({ status, admin_notes: adminNotes, reviewed_at: reviewedAt })
        .eq('id', id);
      return;
    }
  }

  const store = loadLocalStore();
  store.registrations = store.registrations.map((reg) =>
    reg.id === id ? { ...reg, status, adminNotes, reviewedAt } : reg
  );
  saveLocalStore(store);
}

export async function deleteRegistration(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('registrations').delete().eq('id', id);
      return;
    }
  }

  const store = loadLocalStore();
  store.registrations = store.registrations.filter((reg) => reg.id !== id);
  saveLocalStore(store);
  const sync = await waitForServerSync();
  if (!sync.ok) {
    throw new Error(sync.error || 'No se pudo eliminar la inscripción en el servidor.');
  }
}

export async function upsertChampionship(champ: Championship): Promise<Championship> {
  const normalized: Championship = {
    ...champ,
    slug:
      champ.slug ||
      slugify(champ.seasonCode ? `${champ.name}-${champ.seasonCode}` : champ.name) ||
      `champ-${Date.now().toString(36)}`,
  };

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('championships').upsert({
        id: normalized.id,
        slug: normalized.slug,
        name: normalized.name,
        season_code: normalized.seasonCode,
        simulator: normalized.simulator,
        race_class: normalized.raceClass,
        status: normalized.status,
        race_day: normalized.raceDay,
        start_date: normalized.startDate,
        end_date: normalized.endDate,
        total_rounds: normalized.totalRounds,
        entry_fee_ars: normalized.entryFeeArs,
        max_drivers: normalized.maxDrivers,
        description: normalized.description,
        rules_summary: normalized.rulesSummary,
      });
      return normalized;
    }
  }

  const store = loadLocalStore();
  const existing = store.championships.find((c) => c.id === normalized.id);
  const merged: Championship = existing
    ? {
        ...existing,
        ...normalized,
        isPublished:
          normalized.isPublished !== undefined
            ? normalized.isPublished
            : existing.isPublished,
        publishedAt:
          normalized.publishedAt !== undefined
            ? normalized.publishedAt
            : existing.publishedAt,
        registrationOpen:
          normalized.registrationOpen !== undefined
            ? normalized.registrationOpen
            : existing.registrationOpen,
        roundTables:
          normalized.roundTables !== undefined
            ? normalized.roundTables
            : existing.roundTables,
      }
    : {
        ...normalized,
        isPublished: normalized.isPublished ?? false,
        registrationOpen: normalized.registrationOpen ?? false,
        roundTables: normalized.roundTables ?? {},
      };
  store.championships = existing
    ? store.championships.map((c) => (c.id === merged.id ? merged : c))
    : [merged, ...store.championships];
  saveLocalStore(store);
  const sync = await waitForServerSync();
  if (!sync.ok) {
    throw new Error(sync.error || 'No se pudo guardar en el servidor.');
  }
  return merged;
}

export function setChampionshipRegistrationOpen(
  championshipId: string,
  registrationOpen: boolean
): { saved: boolean } {
  const store = loadLocalStore();
  store.championships = store.championships.map((champ) =>
    champ.id === championshipId ? { ...champ, registrationOpen } : champ
  );
  return { saved: saveLocalStore(store) };
}

export function saveChampionshipRoundTable(
  championshipId: string,
  roundNumber: 1 | 2 | 3 | 4,
  table: ChampionshipRoundTable
): { saved: boolean } {
  const store = loadLocalStore();
  store.championships = store.championships.map((champ) => {
    if (champ.id !== championshipId) return champ;
    const sortedRows = [...table.manualStandings].sort(
      (a, b) => b.points - a.points || b.wins - a.wins || b.podiums - a.podiums
    );
    return {
      ...champ,
      roundTables: {
        ...(champ.roundTables ?? {}),
        [roundNumber]: {
          ...table,
          roundNumber,
          manualStandings: sortedRows,
          updatedAt: new Date().toISOString(),
        },
      },
    };
  });
  return { saved: saveLocalStore(store) };
}

export function clearChampionshipRoundTable(
  championshipId: string,
  roundNumber: 1 | 2 | 3 | 4
): boolean {
  const store = loadLocalStore();
  store.championships = store.championships.map((champ) => {
    if (champ.id !== championshipId) return champ;
    const nextTables = { ...(champ.roundTables ?? {}) };
    delete nextTables[roundNumber];
    return { ...champ, roundTables: nextTables };
  });
  return saveLocalStore(store);
}

export function setChampionshipPublished(
  championshipId: string,
  isPublished: boolean
): { saved: boolean } {
  const store = loadLocalStore();
  const nowIso = new Date().toISOString();
  store.championships = store.championships.map((champ) => {
    if (champ.id !== championshipId) return champ;
    const currentTables = { ...(champ.roundTables ?? {}) };
    if (isPublished) {
      const anyRoundPublished = ([1, 2, 3, 4] as const).some(
        (r) => currentTables[r]?.isPublished
      );
      if (!anyRoundPublished) {
        ([1, 2, 3, 4] as const).forEach((r) => {
          const tbl = currentTables[r];
          if (tbl && hasRoundTableContent(tbl)) {
            currentTables[r] = { ...tbl, isPublished: true, updatedAt: nowIso };
          }
        });
      }
    }
    return {
      ...champ,
      isPublished,
      publishedAt: isPublished ? nowIso : champ.publishedAt,
      roundTables: currentTables,
    };
  });
  return { saved: saveLocalStore(store) };
}

export async function deleteChampionship(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('championships').delete().eq('id', id);
      return;
    }
  }
  const store = loadLocalStore();
  store.championships = store.championships.filter((c) => c.id !== id);
  saveLocalStore(store);
  const sync = await waitForServerSync();
  if (!sync.ok) {
    throw new Error(sync.error || 'No se pudo eliminar en el servidor.');
  }
}

export async function addRaceResult(row: RaceResultRow): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('race_results').upsert({
        id: row.id,
        round_id: row.roundId,
        position: row.position,
        pilot_name: row.pilotName,
        car_model: row.carModel,
        car_number: row.carNumber,
        laps: row.laps,
        total_time_or_gap: row.totalTimeOrGap,
        best_lap: row.bestLap,
        points: row.points,
        is_fastest_lap: row.isFastestLap,
        has_penalty: row.hasPenalty,
      });
      return;
    }
  }
  const store = loadLocalStore();
  const exists = store.raceResults.some((r) => r.id === row.id);
  store.raceResults = exists
    ? store.raceResults.map((r) => (r.id === row.id ? row : r))
    : [...store.raceResults, row];
  store.raceResults.sort((a, b) => a.position - b.position);
  saveLocalStore(store);
}

export async function addSanction(sanction: Sanction): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('sanctions').insert({
        id: sanction.id,
        round_id: sanction.roundId,
        pilot_name: sanction.pilotName,
        car_number: sanction.carNumber,
        sanction_type: sanction.sanctionType,
        penalty_detail: sanction.penaltyDetail,
        reason: sanction.reason,
      });
      return;
    }
  }
  const store = loadLocalStore();
  store.sanctions = [sanction, ...store.sanctions];
  store.raceResults = store.raceResults.map((rr) =>
    rr.roundId === sanction.roundId &&
    rr.pilotName.toLowerCase() === sanction.pilotName.toLowerCase()
      ? { ...rr, hasPenalty: true }
      : rr
  );
  saveLocalStore(store);
}

export async function deleteSanction(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('sanctions').delete().eq('id', id);
      return;
    }
  }
  const store = loadLocalStore();
  store.sanctions = store.sanctions.filter((s) => s.id !== id);
  saveLocalStore(store);
}

export async function upsertHistoricalChampion(row: HistoricalChampion): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('historical_champions').upsert({
        id: row.id,
        race_class: row.raceClass,
        league: row.league,
        season_number: row.seasonNumber,
        season_label: row.seasonLabel,
        year: row.year,
        champion_name: row.championName,
        runner_up_name: row.runnerUpName,
        third_place_name: row.thirdPlaceName ?? null,
        notes: row.notes ?? null,
      });
      return;
    }
  }
  const store = loadLocalStore();
  const exists = store.historicalChampions.some((h) => h.id === row.id);
  store.historicalChampions = exists
    ? store.historicalChampions.map((h) => (h.id === row.id ? row : h))
    : [row, ...store.historicalChampions];
  store.historicalChampions.sort((a, b) => b.seasonNumber - a.seasonNumber);
  saveLocalStore(store);
}

export async function deleteHistoricalChampion(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('historical_champions').delete().eq('id', id);
      return;
    }
  }
  const store = loadLocalStore();
  store.historicalChampions = store.historicalChampions.filter((h) => h.id !== id);
  saveLocalStore(store);
}

export async function deleteHistoricalDriverStat(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('historical_driver_stats').delete().eq('id', id);
      return;
    }
  }
  const store = loadLocalStore();
  store.historicalDriverStats = store.historicalDriverStats.filter((d) => d.id !== id);
  saveLocalStore(store);
}

export async function clearAllHistoricalChampions(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('historical_champions').delete().neq('id', '');
      return;
    }
  }
  const store = loadLocalStore();
  store.historicalChampions = [];
  saveLocalStore(store);
}

export async function clearAllHistoricalDriverStats(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('historical_driver_stats').delete().neq('id', '');
      return;
    }
  }
  const store = loadLocalStore();
  store.historicalDriverStats = [];
  saveLocalStore(store);
}

export async function clearAllHistoricalData(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await Promise.all([
        supabase.from('historical_champions').delete().neq('id', ''),
        supabase.from('historical_driver_stats').delete().neq('id', ''),
      ]);
      return;
    }
  }
  const store = loadLocalStore();
  store.historicalChampions = [];
  store.historicalDriverStats = [];
  saveLocalStore(store);
}

export async function clearHistoricalChampionsScope(
  raceClass: HistoricalClass,
  league: SubLeague
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase
        .from('historical_champions')
        .delete()
        .eq('race_class', raceClass)
        .eq('league', league);
      return;
    }
  }
  const store = loadLocalStore();
  store.historicalChampions = store.historicalChampions.filter(
    (h) => !(h.raceClass === raceClass && h.league === league)
  );
  saveLocalStore(store);
}

function zeroOutMetric(
  stat: HistoricalDriverStat,
  metric: DriverStatMetric
): HistoricalDriverStat {
  const winsC1 = metric === 'wins' ? 0 : stat.winsC1;
  const winsC2 = metric === 'wins' ? 0 : stat.winsC2;
  const winsAms = metric === 'wins' ? 0 : stat.winsAms;
  const titlesTp = metric === 'titles' ? 0 : stat.titlesTp;
  const titlesRoc = metric === 'titles' ? 0 : stat.titlesRoc;
  const titlesSilver = metric === 'titles' ? 0 : stat.titlesSilver;
  const appearancesC1 = metric === 'appearances' ? 0 : Number(stat.appearancesC1 ?? 0) || 0;
  const appearancesC2 = metric === 'appearances' ? 0 : Number(stat.appearancesC2 ?? 0) || 0;
  const appearancesAms = metric === 'appearances' ? 0 : Number(stat.appearancesAms ?? 0) || 0;

  return {
    ...stat,
    winsC1,
    winsC2,
    winsAms,
    totalWins: winsC1 + winsC2 + winsAms,
    titlesTp,
    titlesRoc,
    titlesSilver,
    totalTitles: titlesTp + titlesRoc + titlesSilver,
    appearancesC1,
    appearancesC2,
    appearancesAms,
    totalAppearances: appearancesC1 + appearancesC2 + appearancesAms,
  };
}

function hasAnyDriverStat(stat: HistoricalDriverStat): boolean {
  return (
    stat.totalWins > 0 ||
    stat.totalTitles > 0 ||
    (stat.totalAppearances ?? 0) > 0
  );
}

export async function clearDriverMetric(metric: DriverStatMetric): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const patch =
        metric === 'wins'
          ? { wins_c1: 0, wins_c2: 0, wins_ams: 0 }
          : metric === 'titles'
            ? { titles_tp: 0, titles_roc: 0, titles_silver: 0 }
            : { appearances_c1: 0, appearances_c2: 0, appearances_ams: 0 };
      await supabase.from('historical_driver_stats').update(patch).neq('id', '');
      return;
    }
  }
  const store = loadLocalStore();
  store.historicalDriverStats = store.historicalDriverStats
    .map((stat) => zeroOutMetric(stat, metric))
    .filter(hasAnyDriverStat);
  saveLocalStore(store);
}

export async function clearDriverMetricForPilot(
  id: string,
  metric: DriverStatMetric
): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const patch =
        metric === 'wins'
          ? { wins_c1: 0, wins_c2: 0, wins_ams: 0 }
          : metric === 'titles'
            ? { titles_tp: 0, titles_roc: 0, titles_silver: 0 }
            : { appearances_c1: 0, appearances_c2: 0, appearances_ams: 0 };
      await supabase.from('historical_driver_stats').update(patch).eq('id', id);
      return;
    }
  }
  const store = loadLocalStore();
  store.historicalDriverStats = store.historicalDriverStats
    .map((stat) => (stat.id === id ? zeroOutMetric(stat, metric) : stat))
    .filter(hasAnyDriverStat);
  saveLocalStore(store);
}

export async function bulkImportHistoricalChampions(
  rows: HistoricalChampion[],
  mode: 'merge' | 'replace_scope' | 'replace_all',
  scope?: { raceClass: HistoricalClass; league: SubLeague }
): Promise<number> {
  if (rows.length === 0) return 0;

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      if (mode === 'replace_all') {
        await supabase.from('historical_champions').delete().neq('id', '');
      } else if (mode === 'replace_scope') {
        if (scope) {
          await supabase
            .from('historical_champions')
            .delete()
            .eq('race_class', scope.raceClass)
            .eq('league', scope.league);
        } else {
          const pairs = new Map<string, { raceClass: HistoricalClass; league: SubLeague }>();
          rows.forEach((r) => pairs.set(`${r.raceClass}__${r.league}`, { raceClass: r.raceClass, league: r.league }));
          for (const pair of pairs.values()) {
            await supabase
              .from('historical_champions')
              .delete()
              .eq('race_class', pair.raceClass)
              .eq('league', pair.league);
          }
        }
      }
      await supabase.from('historical_champions').upsert(
        rows.map((row) => ({
          id: row.id,
          race_class: row.raceClass,
          league: row.league,
          season_number: row.seasonNumber,
          season_label: row.seasonLabel,
          year: row.year,
          champion_name: row.championName,
          runner_up_name: row.runnerUpName,
          third_place_name: row.thirdPlaceName ?? null,
          notes: row.notes ?? null,
        }))
      );
      return rows.length;
    }
  }

  const store = loadLocalStore();
  let next: HistoricalChampion[];

  if (mode === 'replace_all') {
    next = [...rows];
  } else if (mode === 'replace_scope') {
    const scopeKeys = new Set<string>(
      scope
        ? [`${scope.raceClass}__${scope.league}`]
        : rows.map((r) => `${r.raceClass}__${r.league}`)
    );
    const kept = store.historicalChampions.filter(
      (h) => !scopeKeys.has(`${h.raceClass}__${h.league}`)
    );
    next = [...kept, ...rows];
  } else {
    const map = new Map<string, HistoricalChampion>(
      store.historicalChampions.map((h) => [h.id, h])
    );
    rows.forEach((r) => map.set(r.id, r));
    next = Array.from(map.values());
  }

  next.sort((a, b) => b.seasonNumber - a.seasonNumber || a.raceClass.localeCompare(b.raceClass));
  store.historicalChampions = next;
  saveLocalStore(store);
  return rows.length;
}

export async function bulkImportHistoricalDriverStats(
  rows: HistoricalDriverStat[],
  mode: 'merge' | 'replace_metric' | 'replace_all',
  importedFields?: Partial<ImportedDriverFields>,
  targetMetric?: DriverStatMetric
): Promise<number> {
  if (rows.length === 0) return 0;

  const store = isSupabaseConfigured() ? null : loadLocalStore();
  const baseList: HistoricalDriverStat[] = store
    ? mode === 'replace_metric' && targetMetric
      ? store.historicalDriverStats.map((d) => zeroOutMetric(d, targetMetric))
      : store.historicalDriverStats
    : [];

  const existingByName = new Map<string, HistoricalDriverStat>();
  baseList.forEach((d) => {
    existingByName.set(normalizeText(d.pilotName), d);
  });

  const shouldMergeExisting = mode === 'merge' || mode === 'replace_metric';

  const mergedRows: HistoricalDriverStat[] = rows.map((row) => {
    const rowPresC1 = Number(row.appearancesC1 ?? 0) || 0;
    const rowPresC2 = Number(row.appearancesC2 ?? 0) || 0;
    const rowPresAms = Number(row.appearancesAms ?? 0) || 0;
    if (!shouldMergeExisting || !importedFields) {
      return {
        ...row,
        totalWins: row.winsC1 + row.winsC2 + row.winsAms,
        totalTitles: row.titlesTp + row.titlesRoc + row.titlesSilver,
        appearancesC1: rowPresC1,
        appearancesC2: rowPresC2,
        appearancesAms: rowPresAms,
        totalAppearances: rowPresC1 + rowPresC2 + rowPresAms,
      };
    }
    const existing = existingByName.get(normalizeText(row.pilotName));
    if (!existing) {
      return {
        ...row,
        totalWins: row.winsC1 + row.winsC2 + row.winsAms,
        totalTitles: row.titlesTp + row.titlesRoc + row.titlesSilver,
        appearancesC1: rowPresC1,
        appearancesC2: rowPresC2,
        appearancesAms: rowPresAms,
        totalAppearances: rowPresC1 + rowPresC2 + rowPresAms,
      };
    }
    const winsC1 = importedFields.winsC1 ? row.winsC1 : existing.winsC1;
    const winsC2 = importedFields.winsC2 ? row.winsC2 : existing.winsC2;
    const winsAms = importedFields.winsAms ? row.winsAms : existing.winsAms;
    const titlesTp = importedFields.titlesTp ? row.titlesTp : existing.titlesTp;
    const titlesRoc = importedFields.titlesRoc ? row.titlesRoc : existing.titlesRoc;
    const titlesSilver = importedFields.titlesSilver ? row.titlesSilver : existing.titlesSilver;
    const appearancesC1 = importedFields.appearancesC1
      ? rowPresC1
      : Number(existing.appearancesC1 ?? 0) || 0;
    const appearancesC2 = importedFields.appearancesC2
      ? rowPresC2
      : Number(existing.appearancesC2 ?? 0) || 0;
    const appearancesAms = importedFields.appearancesAms
      ? rowPresAms
      : Number(existing.appearancesAms ?? 0) || 0;
    const activeSinceSeason =
      importedFields.activeSince && row.activeSinceSeason !== '—'
        ? row.activeSinceSeason
        : existing.activeSinceSeason;

    return {
      ...existing,
      pilotName: row.pilotName,
      winsC1,
      winsC2,
      winsAms,
      totalWins: winsC1 + winsC2 + winsAms,
      titlesTp,
      titlesRoc,
      titlesSilver,
      totalTitles: titlesTp + titlesRoc + titlesSilver,
      appearancesC1,
      appearancesC2,
      appearancesAms,
      totalAppearances: appearancesC1 + appearancesC2 + appearancesAms,
      activeSinceSeason,
    };
  });

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      if (mode === 'replace_all') {
        await supabase.from('historical_driver_stats').delete().neq('id', '');
      } else if (mode === 'replace_metric' && targetMetric) {
        const patch =
          targetMetric === 'wins'
            ? { wins_c1: 0, wins_c2: 0, wins_ams: 0 }
            : targetMetric === 'titles'
              ? { titles_tp: 0, titles_roc: 0, titles_silver: 0 }
              : { appearances_c1: 0, appearances_c2: 0, appearances_ams: 0 };
        await supabase.from('historical_driver_stats').update(patch).neq('id', '');
      }
      await supabase.from('historical_driver_stats').upsert(
        mergedRows.map((computed) => ({
          id: computed.id,
          pilot_name: computed.pilotName,
          wins_c1: computed.winsC1,
          wins_c2: computed.winsC2,
          wins_ams: computed.winsAms,
          titles_tp: computed.titlesTp,
          titles_roc: computed.titlesRoc,
          titles_silver: computed.titlesSilver,
          active_since_season: computed.activeSinceSeason,
        }))
      );
      return mergedRows.length;
    }
  }

  if (store) {
    let next: HistoricalDriverStat[];
    if (mode === 'replace_all') {
      next = mergedRows;
    } else {
      const map = new Map<string, HistoricalDriverStat>(
        baseList.map((d) => [d.id, d])
      );
      mergedRows.forEach((r) => map.set(r.id, r));
      next = Array.from(map.values()).filter(hasAnyDriverStat);
    }
    next.sort(
      (a, b) =>
        b.totalWins - a.totalWins ||
        b.totalTitles - a.totalTitles ||
        (b.totalAppearances ?? 0) - (a.totalAppearances ?? 0) ||
        a.pilotName.localeCompare(b.pilotName)
    );
    store.historicalDriverStats = next;
    saveLocalStore(store);
  }
  return mergedRows.length;
}

export async function upsertHistoricalDriverStat(stat: HistoricalDriverStat): Promise<void> {
  const appearancesC1 = Number(stat.appearancesC1 ?? 0) || 0;
  const appearancesC2 = Number(stat.appearancesC2 ?? 0) || 0;
  const appearancesAms = Number(stat.appearancesAms ?? 0) || 0;
  const computed: HistoricalDriverStat = {
    ...stat,
    totalWins: stat.winsC1 + stat.winsC2 + stat.winsAms,
    totalTitles: stat.titlesTp + stat.titlesRoc + stat.titlesSilver,
    appearancesC1,
    appearancesC2,
    appearancesAms,
    totalAppearances: appearancesC1 + appearancesC2 + appearancesAms,
  };

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('historical_driver_stats').upsert({
        id: computed.id,
        pilot_name: computed.pilotName,
        wins_c1: computed.winsC1,
        wins_c2: computed.winsC2,
        wins_ams: computed.winsAms,
        titles_tp: computed.titlesTp,
        titles_roc: computed.titlesRoc,
        titles_silver: computed.titlesSilver,
        active_since_season: computed.activeSinceSeason,
      });
      return;
    }
  }
  const store = loadLocalStore();
  const exists = store.historicalDriverStats.some((d) => d.id === computed.id);
  store.historicalDriverStats = exists
    ? store.historicalDriverStats.map((d) => (d.id === computed.id ? computed : d))
    : [computed, ...store.historicalDriverStats];
  store.historicalDriverStats.sort((a, b) => b.totalWins - a.totalWins);
  saveLocalStore(store);
}

export function updateFeaturedYoutubeUrl(url: string): string {
  const clean = url.trim();
  const store = loadLocalStore();
  store.featuredYoutubeUrl = clean;
  saveLocalStore(store);
  return clean;
}

export function updateChampionshipTableImage(
  raceClass: RaceClass,
  imageUrl: string,
  allowEmpty = false
): { imageUrl: string; saved: boolean } {
  const trimmed = imageUrl.trim();
  const clean =
    trimmed || (allowEmpty ? '' : LEAGUE_CONFIG.championshipTableImages[raceClass]);
  const store = loadLocalStore();
  store.championshipTableImages = {
    ...store.championshipTableImages,
    [raceClass]: clean,
  };
  const saved = saveLocalStore(store);
  return { imageUrl: clean, saved };
}

export function updateChampionshipDisplayMode(
  raceClass: RaceClass,
  mode: ChampionshipDisplayMode
): boolean {
  const store = loadLocalStore();
  store.championshipDisplayMode = {
    ...store.championshipDisplayMode,
    [raceClass]: mode,
  };
  return saveLocalStore(store);
}

export function upsertDriverStanding(row: DriverStanding): { saved: boolean } {
  const store = loadLocalStore();
  const exists = store.standings.some((s) => s.id === row.id);
  const nextStandings = exists
    ? store.standings.map((s) => (s.id === row.id ? row : s))
    : [...store.standings, row];
  nextStandings.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return b.podiums - a.podiums;
  });
  store.standings = nextStandings;
  return { saved: saveLocalStore(store) };
}

export function deleteDriverStanding(id: string): boolean {
  const store = loadLocalStore();
  store.standings = store.standings.filter((s) => s.id !== id);
  return saveLocalStore(store);
}

export function updateChampionshipTableRound(
  raceClass: RaceClass,
  roundNumber: number
): number {
  const clamped = Math.min(
    LEAGUE_CONFIG.totalSeasonRounds,
    Math.max(1, Math.round(roundNumber))
  );
  const store = loadLocalStore();
  store.championshipTableRounds = {
    ...store.championshipTableRounds,
    [raceClass]: clamped,
  };
  saveLocalStore(store);
  return clamped;
}

export function updateResultSlot(
  slotKey: ResultSlotKey,
  patch: Partial<ResultCategoryEntry>
): ResultCategoryEntry {
  const store = loadLocalStore();
  const current = store.resultSlots?.[slotKey] ?? LEAGUE_CONFIG.resultSlots[slotKey];
  const next: ResultCategoryEntry = {
    images:
      patch.images !== undefined && patch.images.length > 0
        ? patch.images
        : current.images,
    roundNumber:
      patch.roundNumber !== undefined
        ? Math.min(
            LEAGUE_CONFIG.totalSeasonRounds,
            Math.max(1, Math.round(patch.roundNumber))
          )
        : current.roundNumber,
    raceDate:
      patch.raceDate !== undefined ? patch.raceDate.trim() : current.raceDate,
    sanctionsImageUrl:
      patch.sanctionsImageUrl !== undefined
        ? patch.sanctionsImageUrl.trim() ||
          LEAGUE_CONFIG.resultSlots[slotKey].sanctionsImageUrl
        : current.sanctionsImageUrl,
    sanctionsText:
      patch.sanctionsText !== undefined
        ? patch.sanctionsText
        : current.sanctionsText,
  };
  store.resultSlots = {
    ...store.resultSlots,
    [slotKey]: next,
  };
  saveLocalStore(store);
  return next;
}

export function createRaceSession(
  input: Omit<RaceSession, 'id' | 'createdAt' | 'images' | 'manualResults'>
): { session: RaceSession; saved: boolean } {
  const store = loadLocalStore();
  const cleanSeason =
    input.seasonCode.trim().toUpperCase() || LEAGUE_CONFIG.currentSeason;
  const session: RaceSession = {
    ...input,
    id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    seasonCode: cleanSeason,
    circuit: input.circuit?.trim() || undefined,
    images: [],
    manualResults: [],
    createdAt: new Date().toISOString(),
  };
  store.raceSessions = sortSessionsNewestFirst([session, ...store.raceSessions]);
  const saved = saveLocalStore(store);
  return { session, saved };
}

export function updateRaceSession(
  sessionId: string,
  patch: Partial<Omit<RaceSession, 'id' | 'createdAt'>>
): { session: RaceSession | null; saved: boolean } {
  const store = loadLocalStore();
  let updated: RaceSession | null = null;
  store.raceSessions = sortSessionsNewestFirst(
    store.raceSessions.map((sess) => {
      if (sess.id !== sessionId) return sess;
      const next: RaceSession = {
        ...sess,
        ...patch,
        seasonCode:
          patch.seasonCode !== undefined
            ? patch.seasonCode.trim().toUpperCase() || sess.seasonCode
            : sess.seasonCode,
        circuit:
          patch.circuit !== undefined
            ? patch.circuit.trim() || undefined
            : sess.circuit,
      };
      updated = next;
      return next;
    })
  );
  if (!updated) return { session: null, saved: false };
  const saved = saveLocalStore(store);
  return { session: updated, saved };
}

export function deleteRaceSession(sessionId: string): boolean {
  const store = loadLocalStore();
  store.raceSessions = store.raceSessions.filter((sess) => sess.id !== sessionId);
  return saveLocalStore(store);
}

export function addSessionImage(
  sessionId: string,
  image: ResultImageItem
): { saved: boolean } {
  const store = loadLocalStore();
  const cleanUrl = image.url.trim();
  if (!cleanUrl) return { saved: false };
  store.raceSessions = sortSessionsNewestFirst(
    store.raceSessions.map((sess) => {
      if (sess.id !== sessionId) return sess;
      return {
        ...sess,
        images: [
          ...sess.images,
          { label: image.label?.trim() || undefined, url: cleanUrl },
        ],
      };
    })
  );
  return { saved: saveLocalStore(store) };
}

export function removeSessionImage(sessionId: string, index: number): boolean {
  const store = loadLocalStore();
  store.raceSessions = sortSessionsNewestFirst(
    store.raceSessions.map((sess) => {
      if (sess.id !== sessionId) return sess;
      return {
        ...sess,
        images: sess.images.filter((_, idx) => idx !== index),
      };
    })
  );
  return saveLocalStore(store);
}

export function addSessionManualResult(
  sessionId: string,
  row: Omit<ManualResultEntry, 'id'>
): { saved: boolean } {
  const store = loadLocalStore();
  const entry: ManualResultEntry = {
    ...row,
    id: `mr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    pilotName: row.pilotName.trim(),
    carModel: row.carModel.trim(),
    totalTimeOrGap: row.totalTimeOrGap.trim(),
    bestLap: row.bestLap.trim(),
  };
  store.raceSessions = sortSessionsNewestFirst(
    store.raceSessions.map((sess) => {
      if (sess.id !== sessionId) return sess;
      const nextRows = [...sess.manualResults, entry].sort(
        (a, b) => a.position - b.position
      );
      return { ...sess, manualResults: nextRows };
    })
  );
  return { saved: saveLocalStore(store) };
}

export function removeSessionManualResult(
  sessionId: string,
  rowId: string
): boolean {
  const store = loadLocalStore();
  store.raceSessions = sortSessionsNewestFirst(
    store.raceSessions.map((sess) => {
      if (sess.id !== sessionId) return sess;
      return {
        ...sess,
        manualResults: sess.manualResults.filter((r) => r.id !== rowId),
      };
    })
  );
  return saveLocalStore(store);
}

/* ---------- ResultRounds: Temporada -> Fecha -> Sesiones ---------- */

export function createResultRound(
  input: Pick<
    ResultRound,
    'seasonCode' | 'category' | 'raceClass' | 'roundNumber' | 'raceDate' | 'circuit'
  >
): { round: ResultRound; saved: boolean } {
  const store = loadLocalStore();
  const cleanSeason =
    input.seasonCode.trim().toUpperCase() || LEAGUE_CONFIG.currentSeason;
  const round: ResultRound = {
    id: `rr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    seasonCode: cleanSeason,
    category: input.category,
    raceClass: input.category === 'copa_laps' ? 'C2' : input.raceClass,
    roundNumber: clampRound(input.roundNumber),
    raceDate: input.raceDate,
    circuit: input.circuit?.trim() || undefined,
    isPublished: false,
    sessions: [],
    createdAt: new Date().toISOString(),
  };
  store.resultRounds = sortResultRoundsNewestFirst([round, ...store.resultRounds]);
  const saved = saveLocalStore(store);
  return { round, saved };
}

export function updateResultRound(
  roundId: string,
  patch: Partial<Omit<ResultRound, 'id' | 'createdAt' | 'sessions'>>
): { round: ResultRound | null; saved: boolean } {
  const store = loadLocalStore();
  let updated: ResultRound | null = null;
  store.resultRounds = sortResultRoundsNewestFirst(
    store.resultRounds.map((round) => {
      if (round.id !== roundId) return round;
      const nextPublished =
        patch.isPublished !== undefined ? patch.isPublished : round.isPublished;
      const next: ResultRound = {
        ...round,
        ...patch,
        seasonCode:
          patch.seasonCode !== undefined
            ? patch.seasonCode.trim().toUpperCase() || round.seasonCode
            : round.seasonCode,
        roundNumber:
          patch.roundNumber !== undefined
            ? clampRound(patch.roundNumber)
            : round.roundNumber,
        circuit:
          patch.circuit !== undefined
            ? patch.circuit.trim() || undefined
            : round.circuit,
        sanctionsImageUrl:
          patch.sanctionsImageUrl !== undefined
            ? patch.sanctionsImageUrl.trim() || undefined
            : round.sanctionsImageUrl,
        isPublished: nextPublished,
        publishedAt:
          patch.isPublished === true
            ? new Date().toISOString()
            : patch.publishedAt !== undefined
              ? patch.publishedAt
              : round.publishedAt,
      };
      updated = next;
      return next;
    })
  );
  if (!updated) return { round: null, saved: false };
  return { round: updated, saved: saveLocalStore(store) };
}

export function deleteResultRound(roundId: string): boolean {
  const store = loadLocalStore();
  store.resultRounds = store.resultRounds.filter((r) => r.id !== roundId);
  return saveLocalStore(store);
}

export function addSessionToResultRound(
  roundId: string,
  sessionType: SessionType
): { session: ResultRoundSession | null; saved: boolean } {
  const store = loadLocalStore();
  let created: ResultRoundSession | null = null;
  store.resultRounds = sortResultRoundsNewestFirst(
    store.resultRounds.map((round) => {
      if (round.id !== roundId) return round;
      const session: ResultRoundSession = {
        id: `rs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sessionType,
        images: [],
        manualResults: [],
        createdAt: new Date().toISOString(),
      };
      created = session;
      return {
        ...round,
        sessions: sortRoundSessions([...round.sessions, session]),
      };
    })
  );
  if (!created) return { session: null, saved: false };
  return { session: created, saved: saveLocalStore(store) };
}

export function removeSessionFromResultRound(
  roundId: string,
  sessionId: string
): boolean {
  const store = loadLocalStore();
  store.resultRounds = sortResultRoundsNewestFirst(
    store.resultRounds.map((round) => {
      if (round.id !== roundId) return round;
      return {
        ...round,
        sessions: round.sessions.filter((s) => s.id !== sessionId),
      };
    })
  );
  return saveLocalStore(store);
}

export function addImageToRoundSession(
  roundId: string,
  sessionId: string,
  image: ResultImageItem
): { saved: boolean } {
  const store = loadLocalStore();
  const cleanUrl = image.url.trim();
  if (!cleanUrl) return { saved: false };
  store.resultRounds = sortResultRoundsNewestFirst(
    store.resultRounds.map((round) => {
      if (round.id !== roundId) return round;
      return {
        ...round,
        sessions: round.sessions.map((sess) => {
          if (sess.id !== sessionId) return sess;
          return {
            ...sess,
            images: [
              ...sess.images,
              { label: image.label?.trim() || undefined, url: cleanUrl },
            ],
          };
        }),
      };
    })
  );
  return { saved: saveLocalStore(store) };
}

export function removeImageFromRoundSession(
  roundId: string,
  sessionId: string,
  imageIndex: number
): boolean {
  const store = loadLocalStore();
  store.resultRounds = sortResultRoundsNewestFirst(
    store.resultRounds.map((round) => {
      if (round.id !== roundId) return round;
      return {
        ...round,
        sessions: round.sessions.map((sess) => {
          if (sess.id !== sessionId) return sess;
          return {
            ...sess,
            images: sess.images.filter((_, idx) => idx !== imageIndex),
          };
        }),
      };
    })
  );
  return saveLocalStore(store);
}

export function addManualRowToRoundSession(
  roundId: string,
  sessionId: string,
  row: Omit<ManualResultEntry, 'id'>
): { saved: boolean } {
  const store = loadLocalStore();
  const entry: ManualResultEntry = {
    ...row,
    id: `rmr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    pilotName: row.pilotName.trim(),
    carModel: row.carModel.trim(),
    totalTimeOrGap: row.totalTimeOrGap.trim(),
    bestLap: row.bestLap.trim(),
  };
  store.resultRounds = sortResultRoundsNewestFirst(
    store.resultRounds.map((round) => {
      if (round.id !== roundId) return round;
      return {
        ...round,
        sessions: round.sessions.map((sess) => {
          if (sess.id !== sessionId) return sess;
          const nextRows = [...sess.manualResults, entry].sort(
            (a, b) => a.position - b.position
          );
          return { ...sess, manualResults: nextRows };
        }),
      };
    })
  );
  return { saved: saveLocalStore(store) };
}

export function removeManualRowFromRoundSession(
  roundId: string,
  sessionId: string,
  rowId: string
): boolean {
  const store = loadLocalStore();
  store.resultRounds = sortResultRoundsNewestFirst(
    store.resultRounds.map((round) => {
      if (round.id !== roundId) return round;
      return {
        ...round,
        sessions: round.sessions.map((sess) => {
          if (sess.id !== sessionId) return sess;
          return {
            ...sess,
            manualResults: sess.manualResults.filter((r) => r.id !== rowId),
          };
        }),
      };
    })
  );
  return saveLocalStore(store);
}

/* ---------- ResultSeasons & Batch Save/Publish + HomeBanners ---------- */

export function addResultSeason(seasonCode: string): {
  seasonCode: string;
  saved: boolean;
} {
  const clean = seasonCode.trim().toUpperCase();
  if (!clean) return { seasonCode: '', saved: false };
  const store = loadLocalStore();
  store.resultSeasons = deriveResultSeasons(store.resultRounds, [
    ...store.resultSeasons,
    clean,
  ]);
  return { seasonCode: clean, saved: saveLocalStore(store) };
}

export function deleteResultSeason(seasonCode: string): boolean {
  const clean = seasonCode.trim().toUpperCase();
  const store = loadLocalStore();
  store.resultRounds = store.resultRounds.filter(
    (r) => r.seasonCode.toUpperCase() !== clean
  );
  store.resultSeasons = store.resultSeasons.filter(
    (s) => s.toUpperCase() !== clean
  );
  return saveLocalStore(store);
}

export function saveSeasonResultRounds(
  seasonCode: string,
  category: ResultCategory,
  raceClass: RaceClass,
  rounds: ResultRound[],
  mode: 'keep' | 'publish' | 'unpublish'
): { saved: boolean; count: number } {
  const cleanSeason = seasonCode.trim().toUpperCase();
  const effectiveClass: RaceClass = category === 'copa_laps' ? 'C2' : raceClass;
  const store = loadLocalStore();

  const existingByNum = new Map<number, ResultRound>();
  store.resultRounds.forEach((r) => {
    if (
      r.seasonCode.toUpperCase() === cleanSeason &&
      r.category === category &&
      (category === 'copa_laps' || r.raceClass === effectiveClass)
    ) {
      existingByNum.set(r.roundNumber, r);
    }
  });

  const others = store.resultRounds.filter((r) => {
    const match =
      r.seasonCode.toUpperCase() === cleanSeason &&
      r.category === category &&
      (category === 'copa_laps' || r.raceClass === effectiveClass);
    return !match;
  });

  const baseMs = Date.now();
  const nextScopeRounds: ResultRound[] = [];

  for (const round of rounds) {
    const hasContent = roundHasContent(round);
    const prev = existingByNum.get(round.roundNumber);
    if (!hasContent) {
      continue;
    }

    const num = clampRound(round.roundNumber);
    const orderedStamp = new Date(baseMs + num * 1000).toISOString();
    let isPublished = prev ? prev.isPublished : Boolean(round.isPublished);
    let publishedAt = prev?.publishedAt ?? round.publishedAt;
    let createdAt = prev?.createdAt ?? round.createdAt;

    if (mode === 'publish') {
      isPublished = true;
      publishedAt = orderedStamp;
      createdAt = orderedStamp;
    } else if (mode === 'unpublish') {
      isPublished = false;
    }

    nextScopeRounds.push({
      ...round,
      seasonCode: cleanSeason,
      category,
      raceClass: effectiveClass,
      roundNumber: num,
      circuit: round.circuit?.trim() || undefined,
      sanctionsImageUrl: round.sanctionsImageUrl?.trim() || undefined,
      sanctionsText: round.sanctionsText?.trim() ? round.sanctionsText : undefined,
      sessions: sortRoundSessions(round.sessions),
      isPublished,
      publishedAt,
      createdAt,
    });
  }

  store.resultRounds = sortResultRoundsNewestFirst([...nextScopeRounds, ...others]);
  store.resultSeasons = deriveResultSeasons(store.resultRounds, [
    ...store.resultSeasons,
    cleanSeason,
  ]);
  const saved = saveLocalStore(store);
  return { saved, count: nextScopeRounds.length };
}

export function setWholeSeasonPublished(
  seasonCode: string,
  isPublished: boolean
): { saved: boolean; count: number } {
  const cleanSeason = seasonCode.trim().toUpperCase();
  const store = loadLocalStore();
  const baseMs = Date.now();
  let count = 0;

  store.resultRounds = sortResultRoundsNewestFirst(
    store.resultRounds.map((r) => {
      if (r.seasonCode.toUpperCase() !== cleanSeason) return r;
      if (isPublished && !roundHasContent(r)) return r;
      count += 1;
      if (isPublished) {
        const orderedStamp = new Date(baseMs + r.roundNumber * 1000).toISOString();
        return {
          ...r,
          isPublished: true,
          publishedAt: orderedStamp,
          createdAt: orderedStamp,
        };
      }
      return {
        ...r,
        isPublished: false,
      };
    })
  );

  return { saved: saveLocalStore(store), count };
}

export function saveHomeBanners(banners: HomeBannerSlide[]): { saved: boolean } {
  const store = loadLocalStore();
  store.homeBanners = banners
    .map((slide, idx) => ({
      id: slide.id?.trim() || `banner-${Date.now()}-${idx}`,
      title: slide.title?.trim() || `Banner ${idx + 1}`,
      imageUrl: (slide.imageUrl || '').trim(),
      alt: (slide.alt || slide.title || `Banner ${idx + 1}`).trim(),
      linkHref: slide.linkHref?.trim() || '',
      linkLabel: slide.linkLabel?.trim() || '',
    }))
    .filter((slide) => Boolean(slide.imageUrl));
  return { saved: saveLocalStore(store) };
}

export function saveSiteContent(content: SiteContentSettings): { saved: boolean } {
  const store = loadLocalStore();
  store.siteContent = mergeSiteContent(content);
  return { saved: saveLocalStore(store) };
}

export function saveSponsors(sponsors: SponsorItem[]): { saved: boolean } {
  const store = loadLocalStore();
  store.sponsors = sponsors
    .map((item, idx) => ({
      id: item.id?.trim() || `sponsor-${Date.now()}-${idx}`,
      name: item.name?.trim() || `Sponsor ${idx + 1}`,
      imageUrl: (item.imageUrl || '').trim(),
      href: item.href?.trim() || undefined,
    }))
    .filter((item) => Boolean(item.imageUrl));
  return { saved: saveLocalStore(store) };
}

export function saveUpcomingSeasons(items: UpcomingSeasonCard[]): { saved: boolean } {
  const store = loadLocalStore();
  store.upcomingSeasons = items.map((item, idx) => ({
    id: item.id?.trim() || `upcoming-${Date.now()}-${idx}`,
    title: item.title?.trim() || `Nuevo campeonato ${idx + 1}`,
    seasonCode: (item.seasonCode?.trim() || LEAGUE_CONFIG.currentSeason).toUpperCase(),
    simulator: item.simulator,
    raceClass: item.simulator === 'Automobilista' ? 'Automobilista' : item.raceClass === 'Automobilista' ? 'C1' : item.raceClass,
    modName: item.modName?.trim() || '',
    imageUrl: (item.imageUrl || '').trim(),
    scheduleText: item.scheduleText?.trim() || 'Horario a confirmar',
    startDateLabel: item.startDateLabel?.trim() || 'Próximamente',
    description: item.description?.trim() || undefined,
    ctaLabel: item.ctaLabel?.trim() || 'INSCRIBITE A LA NUEVA TEMPORADA',
    ctaHref: item.ctaHref?.trim() || '/inscripcion',
    rounds: [...(item.rounds ?? [])]
      .filter((r) => Boolean(r.circuit?.trim()) || Boolean(r.dateLabel?.trim()))
      .map((r, rIdx) => ({
        roundNumber: Number(r.roundNumber) > 0 ? Math.round(Number(r.roundNumber)) : rIdx + 1,
        dateLabel: r.dateLabel?.trim() || 'A confirmar',
        circuit: r.circuit?.trim() || 'Circuito a confirmar',
        notes: r.notes?.trim() || undefined,
      }))
      .sort((a, b) => a.roundNumber - b.roundNumber),
    isPublished: Boolean(item.isPublished),
  }));
  return { saved: saveLocalStore(store) };
}

export function resetSiteContent(): SiteContentSettings {
  const store = loadLocalStore();
  store.siteContent = { ...DEFAULT_SITE_CONTENT };
  saveLocalStore(store);
  return store.siteContent;
}
