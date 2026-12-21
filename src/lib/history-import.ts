import { slugify } from '@/lib/utils';
import type {
  HistoricalChampion,
  HistoricalClass,
  HistoricalDriverStat,
  SubLeague,
} from '@/types/laps';

export interface ParsedSheet {
  name: string;
  rows: string[][];
}

export interface ParsedWorkbook {
  fileName: string;
  sheets: ParsedSheet[];
}

export interface ChampionsImportDefaults {
  raceClass: HistoricalClass;
  league: SubLeague;
}

export type DriverStatMetric = 'wins' | 'titles' | 'appearances';

export interface DriversImportDefaults {
  defaultTitlesLeague: SubLeague;
  defaultWinsClass: 'C1' | 'C2' | 'AMS';
  targetMetric?: DriverStatMetric;
}

export interface ImportedDriverFields {
  winsC1: boolean;
  winsC2: boolean;
  winsAms: boolean;
  titlesTp: boolean;
  titlesRoc: boolean;
  titlesSilver: boolean;
  appearancesC1: boolean;
  appearancesC2: boolean;
  appearancesAms: boolean;
  activeSince: boolean;
}

export interface ChampionsParseResult {
  items: HistoricalChampion[];
  skipped: number;
  detectedHeaders: string[];
  warnings: string[];
}

export interface DriversParseResult {
  items: HistoricalDriverStat[];
  skipped: number;
  detectedHeaders: string[];
  importedFields: ImportedDriverFields;
  warnings: string[];
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\u00a0/g, ' ')
    .replace(/\*+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeClass(value: string): HistoricalClass | null {
  const n = normalizeText(value);
  if (!n) return null;
  if (/\bclase\s*1\b/.test(n) || n === 'c1' || /\bc1\b/.test(n)) return 'C1';
  if (/\bclase\s*2\b/.test(n) || n === 'c2' || /\bc2\b/.test(n)) return 'C2';
  return null;
}

export function normalizeLeague(value: string): SubLeague | null {
  const n = normalizeText(value);
  if (!n) return null;
  if (n.includes('turismo promocional') || n === 'tp' || /\btp\b/.test(n)) {
    return 'Turismo Promocional';
  }
  if (n.includes('roc')) return 'ROC League';
  if (n.includes('silver')) return 'Silver League';
  return null;
}

export function parseSeasonNumber(value: string): number | null {
  const cleaned = cleanCell(value);
  if (!cleaned) return null;
  const match = cleaned.match(/^(?:t|temp(?:orada)?\.?\s*)?(\d{1,3})$/i);
  if (!match) return null;
  const n = parseInt(match[1], 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function parseNonNegInt(value: string): number {
  const cleaned = cleanCell(value).replace(/\*/g, '');
  if (!cleaned) return 0;
  const match = cleaned.match(/-?\d+/);
  if (!match) return 0;
  const n = parseInt(match[0], 10);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cleanCell(current));
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(cleanCell(current));

  // If pipe-delimited markdown table (leading/trailing empty cell)
  if (delimiter === '|') {
    while (out.length > 0 && out[0] === '') out.shift();
    while (out.length > 0 && out[out.length - 1] === '') out.pop();
  }
  return out;
}

export function parsePastedTable(rawText: string): string[][] {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) return [];

  const sample = lines.slice(0, 12);
  const candidates: Array<{ delim: string; score: number }> = [
    { delim: '\t', score: 0 },
    { delim: ';', score: 0 },
    { delim: '|', score: 0 },
    { delim: ',', score: 0 },
  ];

  for (const cand of candidates) {
    let total = 0;
    for (const line of sample) {
      const count = line.split(cand.delim).length - 1;
      if (count > 0) total += count;
    }
    cand.score = total;
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0].score > 0 ? candidates[0].delim : '\t';

  return lines
    .map((line) => splitDelimitedLine(line, best))
    .filter((row) => row.some((cell) => cell.length > 0));
}

export async function readSpreadsheetFile(file: File): Promise<ParsedWorkbook> {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  if (ext === 'csv' || ext === 'txt' || ext === 'tsv') {
    const text = await file.text();
    return {
      fileName: file.name,
      sheets: [{ name: file.name.replace(/\.[^.]+$/, '') || 'Datos', rows: parsePastedTable(text) }],
    };
  }

  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  const sheets: ParsedSheet[] = workbook.SheetNames.map((name) => {
    const sheet = workbook.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      raw: false,
    });
    const rows = matrix.map((row) =>
      Array.isArray(row) ? row.map((cell) => cleanCell(cell)) : []
    );
    return { name, rows };
  });

  return { fileName: file.name, sheets };
}

export function detectDefaultContext(
  sheetName: string,
  rows: string[][]
): { raceClass?: HistoricalClass; league?: SubLeague } {
  const parts: string[] = [sheetName];
  const inspectRows = rows.slice(0, 5);
  for (const row of inspectRows) {
    for (const cell of row) {
      if (cell) parts.push(cell);
    }
  }
  const combined = parts.join(' | ');
  const raceClass = normalizeClass(combined) ?? undefined;
  const league = normalizeLeague(combined) ?? undefined;
  return { raceClass, league };
}

function findChampionsHeader(rows: string[][]): {
  index: number;
  cols: {
    season: number;
    year: number;
    raceClass: number;
    league: number;
    champion: number;
    runnerUp: number;
    third: number;
  };
  headers: string[];
} | null {
  const limit = Math.min(rows.length, 15);
  for (let i = 0; i < limit; i += 1) {
    const row = rows[i];
    if (!row || row.length === 0) continue;
    const norm = row.map(normalizeText);

    let season = -1;
    let year = -1;
    let raceClass = -1;
    let league = -1;
    let champion = -1;
    let runnerUp = -1;
    let third = -1;

    norm.forEach((h, colIdx) => {
      if (!h) return;
      if (season === -1 && (h === 'temporada' || h === 'temp' || h === 'season' || h === 'nro' || h === 'n' || h === 't')) {
        season = colIdx;
      } else if (year === -1 && (h === 'ano' || h === 'anio' || h === 'year')) {
        year = colIdx;
      } else if (raceClass === -1 && (h === 'clase' || h === 'class' || h === 'categoria' || h === 'cat')) {
        raceClass = colIdx;
      } else if (league === -1 && (h === 'liga' || h === 'subliga' || h === 'league' || h === 'torneo')) {
        league = colIdx;
      } else if (
        champion === -1 &&
        !h.includes('sub') &&
        (h === 'campeon' || h === 'champion' || h === 'ganador' || h === 'primero' || h === '1' || h === '1ro' || h === '1o')
      ) {
        champion = colIdx;
      } else if (
        runnerUp === -1 &&
        (h.includes('subcampeon') || h === 'sub' || h.includes('runner') || h === 'segundo' || h === '2' || h === '2do' || h === '2o')
      ) {
        runnerUp = colIdx;
      } else if (
        third === -1 &&
        (h.includes('tercero') || h.includes('tercer') || h === 'third' || h === '3' || h === '3ro' || h === '3o')
      ) {
        third = colIdx;
      }
    });

    if (champion !== -1 && (season !== -1 || runnerUp !== -1)) {
      return {
        index: i,
        cols: { season, year, raceClass, league, champion, runnerUp, third },
        headers: row.filter(Boolean),
      };
    }
  }
  return null;
}

function findDriversHeader(
  rows: string[][],
  targetMetric?: DriverStatMetric
): {
  index: number;
  cols: {
    pilot: number;
    winsC1: number;
    winsC2: number;
    winsAms: number;
    winsGeneric: number;
    titlesTp: number;
    titlesRoc: number;
    titlesSilver: number;
    titlesGeneric: number;
    appearancesC1: number;
    appearancesC2: number;
    appearancesAms: number;
    appearancesGeneric: number;
    activeSince: number;
  };
  headers: string[];
} | null {
  const limit = Math.min(rows.length, 15);
  for (let i = 0; i < limit; i += 1) {
    const row = rows[i];
    if (!row || row.length === 0) continue;
    const norm = row.map(normalizeText);

    let pilot = -1;
    let winsC1 = -1;
    let winsC2 = -1;
    let winsAms = -1;
    let winsGeneric = -1;
    let titlesTp = -1;
    let titlesRoc = -1;
    let titlesSilver = -1;
    let titlesGeneric = -1;
    let appearancesC1 = -1;
    let appearancesC2 = -1;
    let appearancesAms = -1;
    let appearancesGeneric = -1;
    let activeSince = -1;

    norm.forEach((h, colIdx) => {
      if (!h) return;
      if (pilot === -1 && (h === 'piloto' || h === 'nombre' || h === 'driver' || h === 'corredor' || h.includes('nombre piloto'))) {
        pilot = colIdx;
      } else if (
        appearancesC1 === -1 &&
        (h === 'pres c1' || h === 'pres. c1' || h === 'presencias c1' || h === 'carreras c1' || h === 'fechas c1' || h === 'participaciones c1')
      ) {
        appearancesC1 = colIdx;
      } else if (
        appearancesC2 === -1 &&
        (h === 'pres c2' || h === 'pres. c2' || h === 'presencias c2' || h === 'carreras c2' || h === 'fechas c2' || h === 'participaciones c2')
      ) {
        appearancesC2 = colIdx;
      } else if (
        appearancesAms === -1 &&
        (h === 'pres ams' || h === 'pres. ams' || h === 'presencias ams' || h === 'carreras ams' || h === 'fechas ams' || h === 'participaciones ams')
      ) {
        appearancesAms = colIdx;
      } else if (
        appearancesGeneric === -1 &&
        !h.includes('c1') &&
        !h.includes('c2') &&
        !h.includes('ams') &&
        (h === 'presencias' ||
          h === 'pres' ||
          h === 'carreras' ||
          h === 'fechas' ||
          h === 'participaciones' ||
          h === 'total pres' ||
          h === 'total presencias' ||
          h === 'apariciones' ||
          (targetMetric === 'appearances' && (h === 'total' || h === 'cantidad')))
      ) {
        appearancesGeneric = colIdx;
      } else if (
        targetMetric === 'appearances' &&
        appearancesC1 === -1 &&
        !h.includes('tit') &&
        !h.includes('camp') &&
        !h.includes('vic') &&
        h === 'c1'
      ) {
        appearancesC1 = colIdx;
      } else if (
        targetMetric === 'appearances' &&
        appearancesC2 === -1 &&
        !h.includes('tit') &&
        !h.includes('camp') &&
        !h.includes('vic') &&
        h === 'c2'
      ) {
        appearancesC2 = colIdx;
      } else if (
        targetMetric === 'appearances' &&
        appearancesAms === -1 &&
        !h.includes('tit') &&
        !h.includes('camp') &&
        !h.includes('vic') &&
        (h === 'ams' || h === 'automobilista')
      ) {
        appearancesAms = colIdx;
      } else if (winsC1 === -1 && !h.includes('tit') && !h.includes('camp') && !h.includes('pres') && (h === 'vic c1' || h === 'victorias c1' || h === 'ganadas c1' || h === 'c1' || h.includes('vic. c1'))) {
        winsC1 = colIdx;
      } else if (winsC2 === -1 && !h.includes('tit') && !h.includes('camp') && !h.includes('pres') && (h === 'vic c2' || h === 'victorias c2' || h === 'ganadas c2' || h === 'c2' || h.includes('vic. c2'))) {
        winsC2 = colIdx;
      } else if (winsAms === -1 && !h.includes('tit') && !h.includes('camp') && !h.includes('pres') && (h === 'vic ams' || h === 'victorias ams' || h === 'ganadas ams' || h === 'ams' || h === 'automobilista')) {
        winsAms = colIdx;
      } else if (
        winsGeneric === -1 &&
        !h.includes('c1') &&
        !h.includes('c2') &&
        !h.includes('ams') &&
        (h === 'victorias' ||
          h === 'vic' ||
          h === 'triunfos' ||
          h === 'ganadas' ||
          h === 'total vic' ||
          h === 'total victorias' ||
          (targetMetric === 'wins' && (h === 'total' || h === 'cantidad')))
      ) {
        winsGeneric = colIdx;
      } else if (titlesTp === -1 && (h === 'tit tp' || h === 'titulos tp' || h === 'tp' || h.includes('turismo promocional'))) {
        titlesTp = colIdx;
      } else if (titlesRoc === -1 && (h === 'tit roc' || h === 'titulos roc' || h === 'roc' || h.includes('roc league'))) {
        titlesRoc = colIdx;
      } else if (titlesSilver === -1 && (h === 'tit silver' || h === 'titulos silver' || h === 'silver' || h.includes('silv'))) {
        titlesSilver = colIdx;
      } else if (
        titlesGeneric === -1 &&
        !h.includes('sub') &&
        !h.includes('tercer') &&
        !h.includes('tp') &&
        !h.includes('roc') &&
        !h.includes('silv') &&
        (h === 'campeonatos' ||
          h === 'titulos' ||
          h === 'tit' ||
          h === 'championships' ||
          h === 'total titulos' ||
          h === 'total tit' ||
          (targetMetric === 'titles' && (h === 'total' || h === 'cantidad')))
      ) {
        titlesGeneric = colIdx;
      } else if (activeSince === -1 && (h === 'desde' || h === 'activo desde' || h === 'temporada' || h === 'inicio')) {
        activeSince = colIdx;
      }
    });

    const hasMetric =
      winsC1 !== -1 ||
      winsC2 !== -1 ||
      winsAms !== -1 ||
      winsGeneric !== -1 ||
      titlesTp !== -1 ||
      titlesRoc !== -1 ||
      titlesSilver !== -1 ||
      titlesGeneric !== -1 ||
      appearancesC1 !== -1 ||
      appearancesC2 !== -1 ||
      appearancesAms !== -1 ||
      appearancesGeneric !== -1;

    if (pilot !== -1 && hasMetric) {
      return {
        index: i,
        cols: {
          pilot,
          winsC1,
          winsC2,
          winsAms,
          winsGeneric,
          titlesTp,
          titlesRoc,
          titlesSilver,
          titlesGeneric,
          appearancesC1,
          appearancesC2,
          appearancesAms,
          appearancesGeneric,
          activeSince,
        },
        headers: row.filter(Boolean),
      };
    }
  }
  return null;
}

export function pickBestSheetIndex(
  sheets: ParsedSheet[],
  kind: 'champions' | 'drivers',
  targetMetric?: DriverStatMetric
): number {
  let bestIdx = 0;
  let bestScore = -1;

  sheets.forEach((sheet, idx) => {
    let score = 0;
    const normName = normalizeText(sheet.name);
    if (kind === 'champions') {
      const header = findChampionsHeader(sheet.rows);
      if (header) {
        score += 100;
        if (header.cols.season !== -1) score += 20;
        if (header.cols.runnerUp !== -1) score += 15;
        if (header.cols.third !== -1) score += 10;
        if (header.cols.raceClass !== -1) score += 5;
      }
      if (normName.includes('temporada') || normName.includes('campeon')) score += 15;
    } else {
      const header = findDriversHeader(sheet.rows, targetMetric);
      if (header) {
        score += 100;
        if (header.cols.winsC1 !== -1 || header.cols.winsC2 !== -1 || header.cols.winsGeneric !== -1) {
          score += targetMetric === 'wins' ? 25 : 10;
        }
        if (header.cols.titlesGeneric !== -1 || header.cols.titlesTp !== -1 || header.cols.titlesRoc !== -1) {
          score += targetMetric === 'titles' ? 25 : 10;
        }
        if (header.cols.appearancesC1 !== -1 || header.cols.appearancesC2 !== -1 || header.cols.appearancesGeneric !== -1) {
          score += targetMetric === 'appearances' ? 25 : 10;
        }
      }
      if (targetMetric === 'wins' && (normName.includes('ganador') || normName.includes('victoria'))) {
        score += 30;
      } else if (targetMetric === 'titles' && (normName.includes('titulo') || normName.includes('ranking') || normName.includes('campeon'))) {
        score += 30;
      } else if (targetMetric === 'appearances' && (normName.includes('presencia') || normName.includes('carrera'))) {
        score += 30;
      } else if (
        normName.includes('ranking') ||
        normName.includes('piloto') ||
        normName.includes('victoria') ||
        normName.includes('ganador') ||
        normName.includes('titulo') ||
        normName.includes('presencia')
      ) {
        score += 15;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });

  return bestIdx;
}

function isIgnoredRowLabel(text: string): boolean {
  const n = normalizeText(text);
  if (!n) return false;
  return (
    n === 'total' ||
    n === 'totales' ||
    n === 'subtotal' ||
    n === 'promedio' ||
    n.startsWith('nota:') ||
    n.startsWith('nota ')
  );
}

export function parseChampionsGrid(
  rows: string[][],
  defaults: ChampionsImportDefaults
): ChampionsParseResult {
  const warnings: string[] = [];
  const headerMatch = findChampionsHeader(rows);
  let dataRows: string[][];
  let cols: {
    season: number;
    year: number;
    raceClass: number;
    league: number;
    champion: number;
    runnerUp: number;
    third: number;
  };
  let detectedHeaders: string[] = [];

  if (headerMatch) {
    dataRows = rows.slice(headerMatch.index + 1);
    cols = headerMatch.cols;
    detectedHeaders = headerMatch.headers;
  } else {
    // Positional fallback when pasting rows without header line
    const firstValid = rows.find((r) => r.filter(Boolean).length >= 3);
    if (!firstValid) {
      return {
        items: [],
        skipped: rows.length,
        detectedHeaders: [],
        warnings: ['No se encontraron encabezados ni filas con formato de temporadas.'],
      };
    }

    const colCount = firstValid.length;
    const secondCell = cleanCell(firstValid[1]);
    const secondIsClass = Boolean(normalizeClass(secondCell));
    const secondIsYear = /^\d{4}$/.test(secondCell);

    if (colCount >= 5 && secondIsClass) {
      cols = { season: 0, raceClass: 1, champion: 2, runnerUp: 3, third: 4, year: -1, league: -1 };
      detectedHeaders = ['Temporada', 'Clase', 'Campeón', 'Subcampeón', 'Tercero (detectado por orden)'];
    } else if (colCount >= 5 && secondIsYear) {
      cols = { season: 0, year: 1, champion: 2, runnerUp: 3, third: 4, raceClass: -1, league: -1 };
      detectedHeaders = ['Temporada', 'Año', 'Campeón', 'Subcampeón', 'Tercero (detectado por orden)'];
    } else if (colCount >= 4) {
      cols = { season: 0, champion: 1, runnerUp: 2, third: 3, year: -1, raceClass: -1, league: -1 };
      detectedHeaders = ['Temporada', 'Campeón', 'Subcampeón', 'Tercero (detectado por orden)'];
    } else {
      cols = { season: 0, champion: 1, runnerUp: 2, third: -1, year: -1, raceClass: -1, league: -1 };
      detectedHeaders = ['Temporada', 'Campeón', 'Subcampeón (detectado por orden)'];
    }
    dataRows = rows;
    warnings.push('No se detectó fila de encabezados: se usó el orden de columnas.');
  }

  const byId = new Map<string, HistoricalChampion>();
  let skipped = 0;

  for (const row of dataRows) {
    if (!row || row.every((c) => !cleanCell(c))) continue;

    const firstNonEmpty = row.find((c) => cleanCell(c).length > 0) ?? '';
    if (isIgnoredRowLabel(firstNonEmpty)) {
      skipped += 1;
      continue;
    }

    const seasonNumber = cols.season >= 0 ? parseSeasonNumber(row[cols.season] ?? '') : null;
    const championName = cols.champion >= 0 ? cleanCell(row[cols.champion]) : '';
    const runnerUpName = cols.runnerUp >= 0 ? cleanCell(row[cols.runnerUp]) : '';
    const thirdPlaceName = cols.third >= 0 ? cleanCell(row[cols.third]) : '';

    if (!seasonNumber || !championName || isIgnoredRowLabel(championName)) {
      skipped += 1;
      continue;
    }

    const rawClass = cols.raceClass >= 0 ? cleanCell(row[cols.raceClass]) : '';
    const rawLeague = cols.league >= 0 ? cleanCell(row[cols.league]) : '';
    const raceClass = normalizeClass(rawClass) ?? defaults.raceClass;
    const league = normalizeLeague(rawLeague) ?? defaults.league;

    const rawYear = cols.year >= 0 ? parseNonNegInt(row[cols.year] ?? '') : 0;
    const year = rawYear >= 1990 && rawYear <= 2100 ? rawYear : 0;

    const id = `hc-${raceClass.toLowerCase()}-${slugify(league)}-t${seasonNumber}`;
    byId.set(id, {
      id,
      raceClass,
      league,
      seasonNumber,
      seasonLabel: `T${seasonNumber}`,
      year,
      championName,
      runnerUpName,
      thirdPlaceName: thirdPlaceName || undefined,
    });
  }

  const items = Array.from(byId.values()).sort(
    (a, b) => b.seasonNumber - a.seasonNumber || a.raceClass.localeCompare(b.raceClass)
  );

  if (cols.year === -1 && items.length > 0) {
    warnings.push('La tabla no trae columna Año: se mostrará "—" hasta que se cargue.');
  }

  return { items, skipped, detectedHeaders, warnings };
}

export function parseDriverStatsGrid(
  rows: string[][],
  defaults: DriversImportDefaults
): DriversParseResult {
  const warnings: string[] = [];
  const headerMatch = findDriversHeader(rows, defaults.targetMetric);

  if (!headerMatch) {
    return {
      items: [],
      skipped: rows.length,
      detectedHeaders: [],
      importedFields: {
        winsC1: false,
        winsC2: false,
        winsAms: false,
        titlesTp: false,
        titlesRoc: false,
        titlesSilver: false,
        appearancesC1: false,
        appearancesC2: false,
        appearancesAms: false,
        activeSince: false,
      },
      warnings: [
        'No se detectó la fila de encabezados (necesita al menos "Piloto" y una columna de victorias, títulos, campeonatos o presencias).',
      ],
    };
  }

  const { cols, index, headers } = headerMatch;
  const importedFields: ImportedDriverFields = {
    winsC1: cols.winsC1 !== -1 || (cols.winsGeneric !== -1 && defaults.defaultWinsClass === 'C1'),
    winsC2: cols.winsC2 !== -1 || (cols.winsGeneric !== -1 && defaults.defaultWinsClass === 'C2'),
    winsAms: cols.winsAms !== -1 || (cols.winsGeneric !== -1 && defaults.defaultWinsClass === 'AMS'),
    titlesTp:
      cols.titlesTp !== -1 ||
      (cols.titlesGeneric !== -1 && defaults.defaultTitlesLeague === 'Turismo Promocional'),
    titlesRoc:
      cols.titlesRoc !== -1 ||
      (cols.titlesGeneric !== -1 && defaults.defaultTitlesLeague === 'ROC League'),
    titlesSilver:
      cols.titlesSilver !== -1 ||
      (cols.titlesGeneric !== -1 && defaults.defaultTitlesLeague === 'Silver League'),
    appearancesC1:
      cols.appearancesC1 !== -1 ||
      (cols.appearancesGeneric !== -1 && defaults.defaultWinsClass === 'C1'),
    appearancesC2:
      cols.appearancesC2 !== -1 ||
      (cols.appearancesGeneric !== -1 && defaults.defaultWinsClass === 'C2'),
    appearancesAms:
      cols.appearancesAms !== -1 ||
      (cols.appearancesGeneric !== -1 && defaults.defaultWinsClass === 'AMS'),
    activeSince: cols.activeSince !== -1,
  };

  if (cols.titlesGeneric !== -1) {
    warnings.push(
      `Columna genérica de títulos/campeonatos asignada a ${defaults.defaultTitlesLeague}.`
    );
  }
  if (cols.winsGeneric !== -1) {
    warnings.push(
      `Columna genérica de victorias asignada a ${defaults.defaultWinsClass}.`
    );
  }
  if (cols.appearancesGeneric !== -1) {
    warnings.push(
      `Columna genérica de presencias asignada a ${defaults.defaultWinsClass}.`
    );
  }

  const byKey = new Map<string, HistoricalDriverStat>();
  let skipped = 0;

  for (const row of rows.slice(index + 1)) {
    if (!row || row.every((c) => !cleanCell(c))) continue;

    const firstCell = row.find((c) => cleanCell(c).length > 0) ?? '';
    if (isIgnoredRowLabel(firstCell)) {
      skipped += 1;
      continue;
    }

    const pilotName = cleanCell(row[cols.pilot]);
    if (!pilotName || isIgnoredRowLabel(pilotName)) {
      skipped += 1;
      continue;
    }

    const winsC1 =
      cols.winsC1 !== -1
        ? parseNonNegInt(row[cols.winsC1] ?? '')
        : cols.winsGeneric !== -1 && defaults.defaultWinsClass === 'C1'
          ? parseNonNegInt(row[cols.winsGeneric] ?? '')
          : 0;
    const winsC2 =
      cols.winsC2 !== -1
        ? parseNonNegInt(row[cols.winsC2] ?? '')
        : cols.winsGeneric !== -1 && defaults.defaultWinsClass === 'C2'
          ? parseNonNegInt(row[cols.winsGeneric] ?? '')
          : 0;
    const winsAms =
      cols.winsAms !== -1
        ? parseNonNegInt(row[cols.winsAms] ?? '')
        : cols.winsGeneric !== -1 && defaults.defaultWinsClass === 'AMS'
          ? parseNonNegInt(row[cols.winsGeneric] ?? '')
          : 0;

    const titlesTp =
      cols.titlesTp !== -1
        ? parseNonNegInt(row[cols.titlesTp] ?? '')
        : cols.titlesGeneric !== -1 && defaults.defaultTitlesLeague === 'Turismo Promocional'
          ? parseNonNegInt(row[cols.titlesGeneric] ?? '')
          : 0;
    const titlesRoc =
      cols.titlesRoc !== -1
        ? parseNonNegInt(row[cols.titlesRoc] ?? '')
        : cols.titlesGeneric !== -1 && defaults.defaultTitlesLeague === 'ROC League'
          ? parseNonNegInt(row[cols.titlesGeneric] ?? '')
          : 0;
    const titlesSilver =
      cols.titlesSilver !== -1
        ? parseNonNegInt(row[cols.titlesSilver] ?? '')
        : cols.titlesGeneric !== -1 && defaults.defaultTitlesLeague === 'Silver League'
          ? parseNonNegInt(row[cols.titlesGeneric] ?? '')
          : 0;

    const appearancesC1 =
      cols.appearancesC1 !== -1
        ? parseNonNegInt(row[cols.appearancesC1] ?? '')
        : cols.appearancesGeneric !== -1 && defaults.defaultWinsClass === 'C1'
          ? parseNonNegInt(row[cols.appearancesGeneric] ?? '')
          : 0;
    const appearancesC2 =
      cols.appearancesC2 !== -1
        ? parseNonNegInt(row[cols.appearancesC2] ?? '')
        : cols.appearancesGeneric !== -1 && defaults.defaultWinsClass === 'C2'
          ? parseNonNegInt(row[cols.appearancesGeneric] ?? '')
          : 0;
    const appearancesAms =
      cols.appearancesAms !== -1
        ? parseNonNegInt(row[cols.appearancesAms] ?? '')
        : cols.appearancesGeneric !== -1 && defaults.defaultWinsClass === 'AMS'
          ? parseNonNegInt(row[cols.appearancesGeneric] ?? '')
          : 0;

    const activeSinceRaw = cols.activeSince >= 0 ? cleanCell(row[cols.activeSince]).toUpperCase() : '';
    const activeSinceSeason = activeSinceRaw || '—';

    const key = normalizeText(pilotName);
    const id = `hds-${slugify(pilotName)}`;

    byKey.set(key, {
      id,
      pilotName,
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
    });
  }

  const items = Array.from(byKey.values()).sort((a, b) => {
    if (defaults.targetMetric === 'titles') {
      return (
        b.totalTitles - a.totalTitles ||
        b.totalWins - a.totalWins ||
        a.pilotName.localeCompare(b.pilotName)
      );
    }
    if (defaults.targetMetric === 'appearances') {
      return (
        (b.totalAppearances ?? 0) - (a.totalAppearances ?? 0) ||
        b.totalWins - a.totalWins ||
        a.pilotName.localeCompare(b.pilotName)
      );
    }
    return (
      b.totalWins - a.totalWins ||
      b.totalTitles - a.totalTitles ||
      (b.totalAppearances ?? 0) - (a.totalAppearances ?? 0) ||
      a.pilotName.localeCompare(b.pilotName)
    );
  });

  return { items, skipped, detectedHeaders: headers, importedFields, warnings };
}
