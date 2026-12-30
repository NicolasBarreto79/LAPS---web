import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { LEAGUE_CONFIG } from '@/config/league';
import type {
  Championship,
  RaceClass,
  RaceRound,
  Registration,
  UpcomingSeasonCard,
} from '@/types/laps';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatArs(amount: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateAr(isoDate: string, includeTime = false): string {
  const normalized = isoDate.length === 10 ? `${isoDate}T12:00:00-03:00` : isoDate;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return isoDate;

  const options: Intl.DateTimeFormatOptions = includeTime
    ? {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'America/Argentina/Buenos_Aires',
      }
    : {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'America/Argentina/Buenos_Aires',
      };

  return new Intl.DateTimeFormat('es-AR', options).format(date);
}

export function generateReceiptCode(seasonCode: string = LEAGUE_CONFIG.currentSeason): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let randomPart = '';
  for (let i = 0; i < 6; i += 1) {
    randomPart += chars[Math.floor(Math.random() * chars.length)];
  }
  const cleanSeason = seasonCode.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 5) || 'T57';
  return `LAPS-${cleanSeason}-${randomPart}`;
}

function normalizeWhatsAppNumber(override?: string): string {
  const cleaned = (override || '').replace(/\D/g, '');
  return cleaned || LEAGUE_CONFIG.whatsappNumber;
}

export function buildWhatsAppReceiptUrl(
  registration: Pick<
    Registration,
    | 'receiptCode'
    | 'pilotName'
    | 'championshipName'
    | 'simulator'
    | 'raceClass'
    | 'carModel'
    | 'carNumber'
    | 'skinChoice'
    | 'amountArs'
    | 'transferReference'
    | 'receiptFileName'
  >,
  whatsappNumber?: string
): string {
  const vehicleInfo = [
    registration.carModel || null,
    registration.carNumber > 0 ? `#${registration.carNumber}` : null,
  ]
    .filter(Boolean)
    .join(' ');
  const skinLabel =
    registration.skinChoice === 'custom_skin'
      ? 'Skin personalizado (templates solicitados)'
      : registration.skinChoice === 'league_extra'
        ? 'Skin extra de la liga'
        : null;

  const raceClassLabel =
    registration.raceClass === 'C1+C2'
      ? 'C1 + C2 (Ambas clases)'
      : registration.raceClass;

  const lines = [
    '*COMPROBANTE DE INSCRIPCION - L.A.P.S.*',
    `Codigo: ${registration.receiptCode}`,
    `Piloto: ${registration.pilotName}`,
    `Campeonato: ${registration.championshipName}`,
    `Plataforma: ${registration.simulator} | Clase: ${raceClassLabel}`,
    vehicleInfo ? `Numero de auto: ${vehicleInfo}` : null,
    skinLabel ? `Skin: ${skinLabel}` : null,
    `Pago: Transferencia Bancaria - ${formatArs(registration.amountArs)}`,
    registration.transferReference ? `Ref. transferencia: ${registration.transferReference}` : null,
    registration.receiptFileName ? `Archivo adjunto: ${registration.receiptFileName}` : null,
    'Estado: Pendiente de revision',
    '',
    'Envio el comprobante de transferencia para confirmar mi lugar en pista.',
  ].filter(Boolean);

  const text = encodeURIComponent(lines.join('\n'));
  return `https://wa.me/${normalizeWhatsAppNumber(whatsappNumber)}?text=${text}`;
}

export function buildWhatsAppDirectUrl(
  message?: string,
  whatsappNumber?: string
): string {
  const defaultMsg =
    message ||
    'Hola L.A.P.S., quiero consultar sobre los campeonatos individuales e inscripciones por transferencia bancaria.';
  return `https://wa.me/${normalizeWhatsAppNumber(whatsappNumber)}?text=${encodeURIComponent(defaultMsg)}`;
}

/**
 * Calcula la proxima fecha real (Lunes 22:00 ART para C1, Martes 22:00 ART para C2)
 * si las fechas seed quedaron en el pasado, garantizando que el contador siempre este activo.
 */
export function getNextUpcomingRaceInfo(rounds: RaceRound[]): {
  targetIso: string;
  label: string;
  circuit: string;
  raceClass: RaceClass;
  simulator: string;
} {
  const now = Date.now();
  const upcoming = rounds
    .filter((r) => r.status === 'upcoming' && new Date(r.raceDate).getTime() > now)
    .sort((a, b) => new Date(a.raceDate).getTime() - new Date(b.raceDate).getTime());

  if (upcoming.length > 0) {
    const next = upcoming[0];
    return {
      targetIso: next.raceDate,
      label: `Fecha ${next.roundNumber} · ${next.name}`,
      circuit: next.circuit,
      raceClass: next.raceClass,
      simulator: next.simulator,
    };
  }

  // Fallback dinamico: proximo lunes o martes 22:00 hs ART (UTC-3)
  const artNow = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const candidates: Array<{ date: Date; raceClass: RaceClass; dayName: string }> = [];

  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = new Date(
      Date.UTC(
        artNow.getUTCFullYear(),
        artNow.getUTCMonth(),
        artNow.getUTCDate() + offset,
        22 + 3, // 22:00 ART -> 01:00 UTC del dia siguiente
        0,
        0
      )
    );
    const localDay = new Date(candidate.getTime() - 3 * 60 * 60 * 1000).getUTCDay();
    if (candidate.getTime() <= now) continue;
    if (localDay === 1) candidates.push({ date: candidate, raceClass: 'C1', dayName: 'Lunes' });
    if (localDay === 2) candidates.push({ date: candidate, raceClass: 'C2', dayName: 'Martes' });
  }

  candidates.sort((a, b) => a.date.getTime() - b.date.getTime());
  const chosen = candidates[0] ?? {
    date: new Date(now + 2 * 24 * 60 * 60 * 1000),
    raceClass: 'C1' as RaceClass,
    dayName: 'Lunes',
  };

  return {
    targetIso: chosen.date.toISOString(),
    label: `Próxima Fecha · ${chosen.dayName} ${chosen.raceClass}`,
    circuit: chosen.raceClass === 'C1' ? 'Autódromo Roberto Mouras (La Plata)' : 'Autódromo Oscar y Juan Gálvez (Circuito 8)',
    raceClass: chosen.raceClass,
    simulator: 'rFactor',
  };
}

export interface LiveLeagueScheduleState {
  hasEvent: boolean;
  isLive: boolean;
  dayName: string;
  raceClass: RaceClass;
  classLabel: string;
  simulator: string;
  timeRangeLabel: string;
  eventTitle?: string;
  dateParts: { day: string; month: string; year2: string };
  remaining: { days: number; hours: number; minutes: number; seconds: number };
}

export interface LiveLeagueScheduleSources {
  upcomingSeasons?: UpcomingSeasonCard[];
  championships?: Championship[];
}

const WEEKDAY_NAMES_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;

const SPANISH_MONTH_INDEX: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

const RACE_CLASS_DISPLAY_LABEL: Record<RaceClass, string> = {
  C1: 'Clase 1',
  C2: 'Clase 2',
  Automobilista: 'AMS',
};

function parseScheduleDate(
  raw?: string
): { year: number; month: number; day: number } | null {
  const clean = (raw || '').trim();
  if (!clean) return null;

  let year = 0;
  let month = 0;
  let day = 0;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(clean);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    const dmyMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(clean);
    if (dmyMatch) {
      day = Number(dmyMatch[1]);
      month = Number(dmyMatch[2]);
      year = Number(dmyMatch[3]);
    } else {
      const normalized = clean
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      const esMatch = /(\d{1,2})\s+de\s+([a-z]+)\s+de\s+(\d{4})/.exec(normalized);
      if (esMatch && SPANISH_MONTH_INDEX[esMatch[2]]) {
        day = Number(esMatch[1]);
        month = SPANISH_MONTH_INDEX[esMatch[2]];
        year = Number(esMatch[3]);
      }
    }
  }

  if (!year || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function parseScheduleStartTime(text?: string): { hour: number; minute: number } {
  const match = /\b(\d{1,2}):(\d{2})\b/.exec(text || '');
  if (!match) return { hour: 22, minute: 0 };
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (
    Number.isFinite(hour) &&
    Number.isFinite(minute) &&
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59
  ) {
    return { hour, minute };
  }
  return { hour: 22, minute: 0 };
}

function formatHourMinute(hour: number, minute: number): string {
  return `${String(hour % 24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Calcula en tiempo real (hora Argentina UTC-3) la próxima fecha real publicada
 * en `upcomingSeasons` o `championships` con inscripción abierta.
 * Si no hay campeonatos ni fechas futuras cargadas, devuelve `hasEvent: false`.
 */
export function getLiveLeagueSchedule(
  nowMs: number = Date.now(),
  sources?: LiveLeagueScheduleSources
): LiveLeagueScheduleState {
  const ART_OFFSET_MS = 3 * 60 * 60 * 1000;
  const EVENT_DURATION_MS = 2 * 60 * 60 * 1000;

  const toParts = (diffMs: number) => {
    const totalSec = Math.max(0, Math.floor(diffMs / 1000));
    return {
      days: Math.floor(totalSec / 86400),
      hours: Math.floor((totalSec % 86400) / 3600),
      minutes: Math.floor((totalSec % 3600) / 60),
      seconds: totalSec % 60,
    };
  };

  interface ScheduleCandidate {
    startUtcMs: number;
    endUtcMs: number;
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    raceClass: RaceClass;
    simulator: string;
    eventTitle?: string;
  }

  const candidates: ScheduleCandidate[] = [];

  const pushCandidate = (
    dateRaw: string | undefined,
    timeText: string | undefined,
    raceClass: RaceClass,
    simulator: string,
    eventTitle?: string
  ) => {
    const parsedDate = parseScheduleDate(dateRaw);
    if (!parsedDate) return;
    const { hour, minute } = parseScheduleStartTime(timeText);
    const startUtcMs =
      Date.UTC(parsedDate.year, parsedDate.month - 1, parsedDate.day, hour, minute, 0) +
      ART_OFFSET_MS;
    const endUtcMs = startUtcMs + EVENT_DURATION_MS;
    if (endUtcMs <= nowMs) return;

    candidates.push({
      startUtcMs,
      endUtcMs,
      year: parsedDate.year,
      month: parsedDate.month,
      day: parsedDate.day,
      hour,
      minute,
      raceClass,
      simulator,
      eventTitle,
    });
  };

  for (const season of sources?.upcomingSeasons ?? []) {
    if (!season.isPublished) continue;
    let addedRound = false;
    for (const round of season.rounds ?? []) {
      const before = candidates.length;
      pushCandidate(
        round.dateLabel,
        season.scheduleText,
        season.raceClass,
        season.simulator,
        round.circuit || season.title
      );
      if (candidates.length > before) addedRound = true;
    }
    if (!addedRound) {
      pushCandidate(
        season.startDateLabel,
        season.scheduleText,
        season.raceClass,
        season.simulator,
        season.title
      );
    }
  }

  for (const champ of sources?.championships ?? []) {
    if (!champ.registrationOpen || champ.status === 'finished') continue;
    pushCandidate(
      champ.startDate,
      champ.raceDay,
      champ.raceClass,
      champ.simulator,
      champ.name
    );
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.startUtcMs - b.startUtcMs);
    const next = candidates[0];
    const isLive = nowMs >= next.startUtcMs && nowMs < next.endUtcMs;
    const weekdayIdx = new Date(
      Date.UTC(next.year, next.month - 1, next.day, 12, 0, 0)
    ).getUTCDay();
    const startLabel = formatHourMinute(next.hour, next.minute);
    const endLabel = formatHourMinute(next.hour + 2, next.minute);

    return {
      hasEvent: true,
      isLive,
      dayName: WEEKDAY_NAMES_ES[weekdayIdx],
      raceClass: next.raceClass,
      classLabel: RACE_CLASS_DISPLAY_LABEL[next.raceClass],
      simulator: next.simulator,
      timeRangeLabel: isLive
        ? `Termina ${endLabel} hs`
        : `${startLabel} a ${endLabel} hs`,
      eventTitle: next.eventTitle,
      dateParts: {
        day: String(next.day).padStart(2, '0'),
        month: String(next.month).padStart(2, '0'),
        year2: String(next.year).slice(-2),
      },
      remaining: toParts(isLive ? next.endUtcMs - nowMs : next.startUtcMs - nowMs),
    };
  }

  return {
    hasEvent: false,
    isLive: false,
    dayName: '',
    raceClass: 'C1',
    classLabel: 'Sin fecha programada',
    simulator: '',
    timeRangeLabel: 'A confirmar',
    dateParts: { day: '--', month: '--', year2: '--' },
    remaining: { days: 0, hours: 0, minutes: 0, seconds: 0 },
  };
}

export function extractYouTubeVideoId(input: string): string | null {
  const value = input.trim();
  if (!value) return null;

  // ID directo de 11 caracteres
  if (/^[a-zA-Z0-9_-]{11}$/.test(value)) {
    return value;
  }

  try {
    const url = new URL(value.startsWith('http') ? value : `https://${value}`);
    const host = url.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) => ['embed', 'live', 'shorts', 'v'].includes(p));
      if (markerIdx >= 0 && parts[markerIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

export const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export function getDaysInMonth(month: number, year: number): number {
  const safeMonth = Math.min(12, Math.max(1, Math.round(month)));
  const safeYear = Math.min(2100, Math.max(2000, Math.round(year)));
  return new Date(safeYear, safeMonth, 0).getDate();
}

export function buildIsoDate(day: number, month: number, year: number): string {
  const safeYear = Math.min(2100, Math.max(2000, Math.round(year)));
  const safeMonth = Math.min(12, Math.max(1, Math.round(month)));
  const maxDay = getDaysInMonth(safeMonth, safeYear);
  const safeDay = Math.min(maxDay, Math.max(1, Math.round(day)));
  return `${String(safeYear).padStart(4, '0')}-${String(safeMonth).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function parseIsoDateParts(isoDate: string): {
  day: number;
  month: number;
  year: number;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || '').trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { day, month, year };
    }
  }
  const now = new Date();
  return {
    day: now.getDate(),
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  };
}

export function formatDateNumericAr(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || '').trim());
  if (!match) return isoDate || 'Sin fecha';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 1600,
  quality = 0.82
): Promise<string> {
  const rawUrl = await readFileAsDataUrl(file);
  if (typeof window === 'undefined' || !rawUrl.startsWith('data:image/')) {
    return rawUrl;
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.length < rawUrl.length ? compressed : rawUrl);
      } catch {
        resolve(rawUrl);
      }
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}
