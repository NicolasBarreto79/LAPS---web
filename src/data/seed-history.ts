import type { HistoricalChampion, HistoricalClass, HistoricalDriverStat } from '@/types/laps';

const C2_POOL = [
  'Santiago Pereyra',
  'Ramiro Quiroga',
  'Valentín Sosa',
  'Juan Cruz Díaz',
  'Agustín Morales',
  'Maximiliano Torres',
  'Leandro Ibáñez',
  'Rodrigo Vega',
  'Emiliano Paz',
  'Alan Giménez',
  'Sebastián Ortiz',
  'Nahuel Romero',
  'Gustavo Ferreyra',
  'Héctor Domínguez',
  'Carlos Lencina',
  'Mariano Brizuela',
  'Dario Molina',
  'Marcelo Alarcón',
];

const C1_POOL = [
  'Martín Villalba',
  'Lucas Ferraro',
  'Nicolás Barreto',
  'Tomás Aguirre',
  'Federico Ledesma',
  'Gonzalo Pereyra',
  'Diego Benítez',
  'Joaquín Salcedo',
  'Matías Albornoz',
  'Facundo Godoy',
  'Cristian Rojas',
  'Julián Méndez',
  'Ignacio Castellano',
  'Marcos Rivarola',
  'Esteban Maldonado',
  'Pablo Sanabria',
  'Ricardo Villoldo',
  'Alejandro Sosa',
];

// Patrones deterministas para evitar variaciones entre SSR y CSR y reflejar dinastias realistas
const pick = (pool: string[], idx: number) => pool[((idx % pool.length) + pool.length) % pool.length];

const seasonYear = (seasonNumber: number) => 2012 + Math.floor((seasonNumber - 1) / 4);

function buildHistoricalChampions(): HistoricalChampion[] {
  const rows: HistoricalChampion[] = [];

  const configs: Array<{ raceClass: HistoricalClass; pool: string[]; offset: number }> = [
    { raceClass: 'C2', pool: C2_POOL, offset: 0 },
    { raceClass: 'C1', pool: C1_POOL, offset: 5 },
  ];

  for (const { raceClass, pool, offset } of configs) {
    // Turismo Promocional: T1 - T56 (campeon, subcampeon, tercero)
    for (let s = 1; s <= 56; s += 1) {
      let champion = pick(pool, (s * 3 + offset) % 10);
      let runnerUp = pick(pool, s * 5 + 1 + offset);
      let third = pick(pool, s * 7 + 2 + offset);

      // Overrides para temporadas recientes consistentes con los seeds actuales
      if (s === 56 && raceClass === 'C2') {
        champion = 'Santiago Pereyra';
        runnerUp = 'Ramiro Quiroga';
        third = 'Valentín Sosa';
      } else if (s === 55 && raceClass === 'C2') {
        champion = 'Ramiro Quiroga';
        runnerUp = 'Santiago Pereyra';
        third = 'Leandro Ibáñez';
      } else if (s === 56 && raceClass === 'C1') {
        champion = 'Martín Villalba';
        runnerUp = 'Lucas Ferraro';
        third = 'Nicolás Barreto';
      } else if (s === 55 && raceClass === 'C1') {
        champion = 'Lucas Ferraro';
        runnerUp = 'Martín Villalba';
        third = 'Tomás Aguirre';
      }

      if (runnerUp === champion) runnerUp = pick(pool, s + 3);
      if (third === champion || third === runnerUp) third = pick(pool, s + 6);

      rows.push({
        id: `hc-${raceClass.toLowerCase()}-tp-t${s}`,
        raceClass,
        league: 'Turismo Promocional',
        seasonNumber: s,
        seasonLabel: `T${s}`,
        year: seasonYear(s),
        championName: champion,
        runnerUpName: runnerUp,
        thirdPlaceName: third,
        notes: s === 56 ? 'Definición en última fecha.' : undefined,
      });
    }

    // ROC League: T24 - T56 (campeon y subcampeon)
    for (let s = 24; s <= 56; s += 1) {
      let champion = pick(pool, ((s + 2) * 3 + offset) % 9);
      let runnerUp = pick(pool, s * 4 + 3 + offset);

      if (s === 56 && raceClass === 'C2') {
        champion = 'Ramiro Quiroga';
        runnerUp = 'Juan Cruz Díaz';
      } else if (s === 55 && raceClass === 'C2') {
        champion = 'Juan Cruz Díaz';
        runnerUp = 'Rodrigo Vega';
      } else if (s === 56 && raceClass === 'C1') {
        champion = 'Nicolás Barreto';
        runnerUp = 'Tomás Aguirre';
      } else if (s === 55 && raceClass === 'C1') {
        champion = 'Tomás Aguirre';
        runnerUp = 'Federico Ledesma';
      }

      if (runnerUp === champion) runnerUp = pick(pool, s + 4);

      rows.push({
        id: `hc-${raceClass.toLowerCase()}-roc-t${s}`,
        raceClass,
        league: 'ROC League',
        seasonNumber: s,
        seasonLabel: `T${s}`,
        year: seasonYear(s),
        championName: champion,
        runnerUpName: runnerUp,
      });
    }

    // Silver League: T53 - T56 (campeon y subcampeon)
    for (let s = 53; s <= 56; s += 1) {
      let champion = pick(pool, s * 2 + 4 + offset);
      let runnerUp = pick(pool, s * 3 + 7 + offset);

      if (s === 56 && raceClass === 'C2') {
        champion = 'Agustín Morales';
        runnerUp = 'Maximiliano Torres';
      } else if (s === 55 && raceClass === 'C2') {
        champion = 'Maximiliano Torres';
        runnerUp = 'Alan Giménez';
      } else if (s === 56 && raceClass === 'C1') {
        champion = 'Joaquín Salcedo';
        runnerUp = 'Matías Albornoz';
      } else if (s === 55 && raceClass === 'C1') {
        champion = 'Matías Albornoz';
        runnerUp = 'Facundo Godoy';
      }

      if (runnerUp === champion) runnerUp = pick(pool, s + 8);

      rows.push({
        id: `hc-${raceClass.toLowerCase()}-silver-t${s}`,
        raceClass,
        league: 'Silver League',
        seasonNumber: s,
        seasonLabel: `T${s}`,
        year: seasonYear(s),
        championName: champion,
        runnerUpName: runnerUp,
      });
    }
  }

  return rows.sort((a, b) => b.seasonNumber - a.seasonNumber);
}

export const SEED_HISTORICAL_CHAMPIONS: HistoricalChampion[] = buildHistoricalChampions();

function buildHistoricalDriverStats(champions: HistoricalChampion[]): HistoricalDriverStat[] {
  const map = new Map<
    string,
    {
      winsC1: number;
      winsC2: number;
      winsAms: number;
      titlesTp: number;
      titlesRoc: number;
      titlesSilver: number;
      minSeason: number;
    }
  >();

  const ensure = (name: string) => {
    let entry = map.get(name);
    if (!entry) {
      entry = {
        winsC1: 0,
        winsC2: 0,
        winsAms: 0,
        titlesTp: 0,
        titlesRoc: 0,
        titlesSilver: 0,
        minSeason: 56,
      };
      map.set(name, entry);
    }
    return entry;
  };

  for (const row of champions) {
    const champ = ensure(row.championName);
    if (row.league === 'Turismo Promocional') champ.titlesTp += 1;
    if (row.league === 'ROC League') champ.titlesRoc += 1;
    if (row.league === 'Silver League') champ.titlesSilver += 1;
    if (row.seasonNumber < champ.minSeason) champ.minSeason = row.seasonNumber;

    const runner = ensure(row.runnerUpName);
    if (row.seasonNumber < runner.minSeason) runner.minSeason = row.seasonNumber;

    if (row.thirdPlaceName) {
      const third = ensure(row.thirdPlaceName);
      if (row.seasonNumber < third.minSeason) third.minSeason = row.seasonNumber;
    }
  }

  // Asignar victorias acumuladas realistas y deterministicas
  const allNames = Array.from(map.keys()).sort();
  allNames.forEach((name, idx) => {
    const entry = map.get(name)!;
    const isC1 = C1_POOL.includes(name);
    const titleWeight = entry.titlesTp * 6 + entry.titlesRoc * 4 + entry.titlesSilver * 2;
    if (isC1) {
      entry.winsC1 = 10 + titleWeight + ((idx * 7) % 24);
      entry.winsC2 = (idx % 3 === 0 ? 4 + ((idx * 3) % 12) : (idx * 2) % 6);
      entry.winsAms = idx % 2 === 0 ? 2 + ((idx * 5) % 9) : 0;
    } else {
      entry.winsC2 = 11 + titleWeight + ((idx * 5) % 26);
      entry.winsC1 = idx % 4 === 0 ? 3 + ((idx * 2) % 10) : (idx % 5);
      entry.winsAms = idx % 5 === 0 ? 1 + (idx % 4) : 0;
    }
  });

  // Ajustar maximos ganadores conocidos para coherencia visual
  const boost: Array<[string, Partial<{ winsC1: number; winsC2: number; winsAms: number }>]> = [
    ['Martín Villalba', { winsC1: 68, winsC2: 14, winsAms: 11 }],
    ['Santiago Pereyra', { winsC1: 9, winsC2: 74, winsAms: 4 }],
    ['Lucas Ferraro', { winsC1: 54, winsC2: 8, winsAms: 15 }],
    ['Ramiro Quiroga', { winsC1: 6, winsC2: 61, winsAms: 3 }],
    ['Nicolás Barreto', { winsC1: 42, winsC2: 19, winsAms: 7 }],
    ['Ignacio Castellano', { winsC1: 28, winsC2: 5, winsAms: 22 }],
  ];
  for (const [name, overrides] of boost) {
    const entry = ensure(name);
    Object.assign(entry, overrides);
  }

  return Array.from(map.entries())
    .map(([pilotName, s], idx) => {
      const seasonsActive = Math.max(1, 57 - s.minSeason);
      const isC1 = C1_POOL.includes(pilotName);
      const appearancesC1 = isC1
        ? seasonsActive * 4 + ((idx * 3) % 12)
        : s.winsC1 > 0
          ? s.winsC1 * 2 + (idx % 6)
          : 0;
      const appearancesC2 = !isC1
        ? seasonsActive * 4 + ((idx * 5) % 14)
        : s.winsC2 > 0
          ? s.winsC2 * 2 + (idx % 8)
          : 0;
      const appearancesAms = s.winsAms > 0 ? s.winsAms * 3 + (idx % 5) : idx % 4 === 0 ? 4 + (idx % 6) : 0;
      return {
        id: `hds-${idx + 1}`,
        pilotName,
        winsC1: s.winsC1,
        winsC2: s.winsC2,
        winsAms: s.winsAms,
        totalWins: s.winsC1 + s.winsC2 + s.winsAms,
        titlesTp: s.titlesTp,
        titlesRoc: s.titlesRoc,
        titlesSilver: s.titlesSilver,
        totalTitles: s.titlesTp + s.titlesRoc + s.titlesSilver,
        appearancesC1,
        appearancesC2,
        appearancesAms,
        totalAppearances: appearancesC1 + appearancesC2 + appearancesAms,
        activeSinceSeason: `T${s.minSeason}`,
      };
    })
    .sort((a, b) => b.totalWins - a.totalWins);
}

export const SEED_HISTORICAL_DRIVER_STATS: HistoricalDriverStat[] = buildHistoricalDriverStats(
  SEED_HISTORICAL_CHAMPIONS
);
