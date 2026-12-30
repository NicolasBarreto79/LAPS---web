import type {
  ChampionshipDisplayMode,
  HomeBannerSlide,
  RaceClass,
  RegistrationStatus,
  ResultCategory,
  ResultCategoryEntry,
  ResultSlotKey,
  SanctionType,
  SessionType,
  SiteContentSettings,
  SponsorItem,
  UpcomingSeasonCard,
} from '@/types/laps';

export const LEAGUE_CONFIG = {
  shortName: 'L.A.P.S.',
  fullName: 'Liga Argentina de Pilotos de Simuladores',
  tagline: 'Competencia individual de alto rendimiento en rFactor y Automobilista',
  currentSeason: 'T57',
  whatsappNumber: (process.env.NEXT_PUBLIC_LAPS_WHATSAPP || '5491138452090').replace(/\D/g, ''),
  bankTransfer: {
    methodLabel: 'Transferencia Bancaria',
    alias: process.env.NEXT_PUBLIC_LAPS_BANK_ALIAS || 'LAPS.SIMRACING.ARG',
    cbu: process.env.NEXT_PUBLIC_LAPS_BANK_CBU || '0000003100084920175632',
    holder:
      process.env.NEXT_PUBLIC_LAPS_BANK_HOLDER || 'Liga Argentina de Pilotos de Simulators',
    bankName: process.env.NEXT_PUBLIC_LAPS_BANK_NAME || 'Banco Galicia · Cuenta Corriente en ARS',
  },
  socials: {
    instagram: process.env.NEXT_PUBLIC_LAPS_INSTAGRAM || 'https://instagram.com/lapssimracing',
    youtube:
      process.env.NEXT_PUBLIC_LAPS_YOUTUBE || 'https://www.youtube.com/@cristianpaduan518',
    youtubeC2Ams:
      process.env.NEXT_PUBLIC_LAPS_YOUTUBE_C2_AMS ||
      'https://www.youtube.com/@cristianpaduan518',
    youtubeC1:
      process.env.NEXT_PUBLIC_LAPS_YOUTUBE_C1 ||
      'https://www.youtube.com/channel/UCjwouOh8H9pI2_O40Dd5FkQ',
    facebook:
      process.env.NEXT_PUBLIC_LAPS_FACEBOOK ||
      'https://www.facebook.com/share/g/1Jvh4HZwUH/',
  },
  featuredYoutubeUrl:
    process.env.NEXT_PUBLIC_LAPS_YOUTUBE_VIDEO_URL ||
    'https://www.youtube.com/watch?v=FYPUqwei8-s&t=5712s',
  homeBanners: [
    {
      id: 'nicolas-barreto',
      title: 'Nicolás Barreto',
      imageUrl: '/images/winners/winner-1-nicolas-barreto.jpeg',
      alt: 'Nicolás Barreto campeón en L.A.P.S.',
      linkHref: '/campeonatos',
      linkLabel: 'Ver campeonatos',
    },
    {
      id: 'sergio-ramos',
      title: 'Sergio Ramos',
      imageUrl: '/images/winners/winner-2-sergio-ramos.jpeg',
      alt: 'Sergio Ramos campeón en L.A.P.S.',
      linkHref: '/campeonatos',
      linkLabel: 'Ver campeonatos',
    },
    {
      id: 'gustavo-olmedo',
      title: 'Gustavo Olmedo',
      imageUrl: '/images/winners/winner-3-gustavo-olmedo.jpeg',
      alt: 'Gustavo Olmedo campeón en L.A.P.S.',
      linkHref: '/campeonatos',
      linkLabel: 'Ver campeonatos',
    },
  ] as HomeBannerSlide[],
  sponsors: [
    {
      id: 'sponsor-1',
      name: 'Apex Sim',
      imageUrl: '/images/sponsors/sponsor-1.svg',
    },
    {
      id: 'sponsor-2',
      name: 'Turbo Lab',
      imageUrl: '/images/sponsors/sponsor-2.svg',
    },
    {
      id: 'sponsor-3',
      name: 'Paddock Arg',
      imageUrl: '/images/sponsors/sponsor-3.svg',
    },
    {
      id: 'sponsor-4',
      name: 'Grip Pro',
      imageUrl: '/images/sponsors/sponsor-4.svg',
    },
    {
      id: 'sponsor-5',
      name: 'Telemetry X',
      imageUrl: '/images/sponsors/sponsor-5.svg',
    },
    {
      id: 'sponsor-6',
      name: 'SimCockpit',
      imageUrl: '/images/sponsors/sponsor-6.svg',
    },
  ] as SponsorItem[],
  upcomingSeasons: [
    {
      id: 'upcoming-t58-c1',
      title: 'Clase 1 · Apertura 2027',
      seasonCode: 'T58',
      simulator: 'rFactor',
      raceClass: 'C1',
      modName: 'Turismo Promocional C1 (Mod oficial L.A.P.S.)',
      imageUrl: '/images/winners/winner-1-nicolas-barreto.jpeg',
      scheduleText: 'Lunes · 22:00 a 00:00 hs (ARG)',
      startDateLabel: '18 de enero de 2027',
      description:
        'Nueva temporada de la división mayor con fechas especiales y sistema de lastres por campeonato.',
      ctaLabel: 'INSCRIBITE A LA NUEVA TEMPORADA',
      ctaHref: '/inscripcion',
      rounds: [
        { roundNumber: 1, dateLabel: '18/01/2027', circuit: 'Autódromo Ciudad de Paraná' },
        { roundNumber: 2, dateLabel: '25/01/2027', circuit: 'Autódromo Roberto Mouras (La Plata)' },
        { roundNumber: 3, dateLabel: '01/02/2027', circuit: 'Autódromo Oscar y Juan Gálvez (Cto. 8)' },
        { roundNumber: 4, dateLabel: '08/02/2027', circuit: 'Autódromo Ciudad de Concordia', notes: 'Fecha coronación' },
      ],
      isPublished: true,
    },
    {
      id: 'upcoming-t58-c2',
      title: 'Clase 2 · Apertura 2027',
      seasonCode: 'T58',
      simulator: 'rFactor',
      raceClass: 'C2',
      modName: 'Turismo Promocional C2 (Mod oficial L.A.P.S.)',
      imageUrl: '/images/winners/winner-2-sergio-ramos.jpeg',
      scheduleText: 'Martes · 22:00 a 00:00 hs (ARG)',
      startDateLabel: '19 de enero de 2027',
      description:
        'La categoría más histórica de L.A.P.S. con divisiones ROC League y Silver League en pista.',
      ctaLabel: 'INSCRIBITE A LA NUEVA TEMPORADA',
      ctaHref: '/inscripcion',
      rounds: [
        { roundNumber: 1, dateLabel: '19/01/2027', circuit: 'Autódromo Juan María Traverso (San Nicolás)' },
        { roundNumber: 2, dateLabel: '26/01/2027', circuit: 'Autódromo Oscar y Juan Gálvez (Cto. 8)' },
        { roundNumber: 3, dateLabel: '02/02/2027', circuit: 'Autódromo Concepción del Uruguay' },
        { roundNumber: 4, dateLabel: '09/02/2027', circuit: 'Autódromo Ciudad de Paraná', notes: 'Fecha coronación' },
      ],
      isPublished: true,
    },
    {
      id: 'upcoming-ams-2027',
      title: 'Copa Automobilista 2027',
      seasonCode: 'AMS27',
      simulator: 'Automobilista',
      raceClass: 'Automobilista',
      modName: 'Stock Car V8 (Build oficial de liga)',
      imageUrl: '/images/winners/winner-3-gustavo-olmedo.jpeg',
      scheduleText: 'Jueves · 22:00 a 00:00 hs (ARG)',
      startDateLabel: '4 de febrero de 2027',
      description:
        'Carreras largas con estrategia de compuestos y parada obligatoria en trazados sudamericanos.',
      ctaLabel: 'INSCRIBITE A LA NUEVA TEMPORADA',
      ctaHref: '/inscripcion',
      rounds: [
        { roundNumber: 1, dateLabel: '04/02/2027', circuit: 'Termas de Río Hondo' },
        { roundNumber: 2, dateLabel: '11/02/2027', circuit: 'Interlagos (São Paulo)' },
        { roundNumber: 3, dateLabel: '18/02/2027', circuit: 'Autódromo El Villicum (San Juan)' },
        { roundNumber: 4, dateLabel: '25/02/2027', circuit: 'Curitiba (Brasil)', notes: 'Puntaje doble' },
      ],
      isPublished: true,
    },
  ] as UpcomingSeasonCard[],
  liveTimingUrl:
    process.env.NEXT_PUBLIC_LAPS_LIVE_TIMING_URL || 'http://38.180.185.183:33999/tracks',
  regulations: {
    c1c2Pdf:
      process.env.NEXT_PUBLIC_LAPS_REG_C1C2_PDF || '/reglamentos/reglamento-c1-c2.pdf',
    amsPdf:
      process.env.NEXT_PUBLIC_LAPS_REG_AMS_PDF || '/reglamentos/reglamento-ams.pdf',
  },
  championshipTableImages: {
    C1: process.env.NEXT_PUBLIC_LAPS_TABLE_C1 || '/images/campeonatos/clase-1.jpg',
    C2: process.env.NEXT_PUBLIC_LAPS_TABLE_C2 || '/images/campeonatos/clase-2.jpg',
    Automobilista:
      process.env.NEXT_PUBLIC_LAPS_TABLE_AMS || '/images/campeonatos/ams.png',
  } as Record<RaceClass, string>,
  totalSeasonRounds: 4,
  championshipTableRounds: {
    C1: 4,
    C2: 4,
    Automobilista: 4,
  } as Record<RaceClass, number>,
  championshipDisplayMode: {
    C1: 'image',
    C2: 'image',
    Automobilista: 'manual',
  } as Record<RaceClass, ChampionshipDisplayMode>,
  resultSlots: {
    general_C1: {
      images: [
        { label: 'Final 1', url: '/images/resultados/c1-general-final-1.jpg' },
        { label: 'Final 2', url: '/images/resultados/c1-general-final-2.jpg' },
      ],
      roundNumber: 4,
      raceDate: '2026-12-14',
      sanctionsImageUrl: '/images/resultados/c1-sanciones.jpg',
      sanctionsText: '',
    },
    general_C2: {
      images: [
        { label: 'Final 1', url: '/images/resultados/c2-general-final-1.jpg' },
        { label: 'Final 2', url: '/images/resultados/c2-general-final-2.jpg' },
      ],
      roundNumber: 4,
      raceDate: '2026-12-15',
      sanctionsImageUrl: '/images/resultados/c2-sanciones.jpg',
      sanctionsText: '',
    },
    general_Automobilista: {
      images: [{ url: '/images/resultados/ams-general.jpg' }],
      roundNumber: 4,
      raceDate: '2026-12-17',
      sanctionsImageUrl: '/images/resultados/ams-sanciones.jpg',
      sanctionsText: '',
    },
    roc_league_C1: {
      images: [{ url: '/images/resultados/c1-roc-league.jpg' }],
      roundNumber: 4,
      raceDate: '2026-12-14',
    },
    roc_league_C2: {
      images: [{ label: 'Semifinal', url: '/images/resultados/c2-roc-league.jpg' }],
      roundNumber: 4,
      raceDate: '2026-12-15',
    },
    roc_league_Automobilista: {
      images: [{ url: '/images/resultados/ams-roc-league.jpg' }],
      roundNumber: 4,
      raceDate: '2026-12-17',
    },
    silver_league_C1: {
      images: [{ url: '/images/resultados/c1-silver-league.jpg' }],
      roundNumber: 4,
      raceDate: '2026-12-14',
    },
    silver_league_C2: {
      images: [{ url: '/images/resultados/c2-silver-league.jpg' }],
      roundNumber: 4,
      raceDate: '2026-12-15',
    },
    silver_league_Automobilista: {
      images: [{ url: '/images/resultados/ams-silver-league.jpg' }],
      roundNumber: 4,
      raceDate: '2026-12-17',
    },
    copa_laps: {
      images: [{ url: '/images/resultados/copa-laps.jpg' }],
      roundNumber: 4,
      raceDate: '',
    },
  } as Record<ResultSlotKey, ResultCategoryEntry>,
  weeklySchedule: [
    {
      raceClass: 'C1' as RaceClass,
      day: 'Lunes',
      time: '22:00 hs (ARG)',
      simulator: 'rFactor',
      format: 'Clasificación + 2 Series + Final a 22 vueltas',
      accent: 'neon',
    },
    {
      raceClass: 'C2' as RaceClass,
      day: 'Martes',
      time: '22:00 hs (ARG)',
      simulator: 'rFactor',
      format: 'Clasificación + 2 Series + Final a 20 vueltas',
      accent: 'cobalt',
    },
    {
      raceClass: 'Automobilista' as RaceClass,
      day: 'Jueves',
      time: '22:00 hs (ARG)',
      simulator: 'Automobilista',
      format: 'Clasificación + Carrera Especial a 35 min',
      accent: 'cyan',
    },
  ],
} as const;

export const CARS_BY_CLASS: Record<RaceClass, string[]> = {
  C1: [
    'Fiat Uno Fire',
    'Fiat Uno Way',
    'Volkswagen Gol Trend C1',
    'Renault Clio C1',
    'Chevrolet Corsa C1',
  ],
  C2: [
    'Chevrolet Corsa Classic',
    'Volkswagen Up!',
    'Fiat Way',
    'Ford Ka Viral',
    'Renault Kwid',
    'Suzuki Fun',
  ],
  Automobilista: [
    'Stock Car V8',
    'Super V8',
    'Mini Challenge',
    'Formula 3 Brasil',
    'Marcas Touring',
  ],
};

export const SANCTION_TYPE_LABELS: Record<SanctionType, string> = {
  time_penalty: 'Recargo de tiempo',
  position_penalty: 'Pérdida de puestos',
  grid_drop: 'Recargo de grilla',
  reprimand: 'Apercibimiento',
  exclusion: 'Exclusión',
};

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  pending_review: 'Pendiente de revisión',
  approved: 'Aprobada',
  rejected: 'Rechazada',
};

export const SESSION_TYPE_LABELS: Record<SessionType, string> = {
  final_1: 'Final 1',
  final_2: 'Final 2',
  sprint: 'Sprint',
  extra_larga: 'Extra Larga',
};

export const SESSION_TYPES: SessionType[] = [
  'final_1',
  'final_2',
  'sprint',
  'extra_larga',
];

export const RESULT_CATEGORY_LABELS: Record<ResultCategory, string> = {
  general: 'General',
  roc_league: 'ROC League',
  silver_league: 'Silver League',
  copa_laps: 'Copa LAPS',
};

export const RACE_CLASS_LABELS: Record<RaceClass, string> = {
  C1: 'Clase 1',
  C2: 'Clase 2',
  Automobilista: 'AMS',
};

export const DEFAULT_SEASONS = ['T57', 'T56', 'T55', 'T54'] as const;

export const DEFAULT_SITE_CONTENT: SiteContentSettings = {
  currentSeason: LEAGUE_CONFIG.currentSeason,
  tickerSeasonText: 'Temporada 57 en curso · rFactor y Automobilista',
  heroTitle: 'Últimos ganadores',
  heroSubtitle: 'Los pilotos que se subieron a lo más alto del podio en las últimas fechas.',
  registrationSectionTitle: 'Inscripciones y próxima fecha',
  registrationSectionSubtitle:
    'Anotate para correr en rFactor o Automobilista y seguí la cuenta regresiva oficial.',
  registrationBadge: `Temporada ${LEAGUE_CONFIG.currentSeason} · Inscripciones abiertas`,
  registrationCardTitle: 'Liga Argentina de Pilotos de Simuladores',
  registrationCardDescription: 'Sumate a la próxima fecha en rFactor o Automobilista.',
  registrationCtaLabel: 'Inscribirme ahora',
  youtubeTitle: 'Mirá en vivo nuestras carreras',
  youtubeSubtitle: 'Reviví lo mejor de cada fecha en nuestro canal oficial de YouTube.',
  liveTimingTitle: 'Tiempos en vivo',
  liveTimingSubtitle: 'Seguí vuelta a vuelta la clasificación y las carreras en tiempo real.',
  liveTimingHeadline: '¡Seguí nuestros tiempos en vivo!',
  liveTimingUrl: LEAGUE_CONFIG.liveTimingUrl,
  skinTemplatesRfactorUrl: process.env.NEXT_PUBLIC_LAPS_TEMPLATES_RFACTOR_URL || '',
  skinTemplatesAmsUrl: process.env.NEXT_PUBLIC_LAPS_TEMPLATES_AMS_URL || '',
  bankAlias: LEAGUE_CONFIG.bankTransfer.alias,
  bankCbu: LEAGUE_CONFIG.bankTransfer.cbu,
  bankHolder: LEAGUE_CONFIG.bankTransfer.holder,
  bankName: LEAGUE_CONFIG.bankTransfer.bankName,
  whatsappNumber: LEAGUE_CONFIG.whatsappNumber,
};

export const NAV_LINKS = [
  { href: '/', label: 'Inicio' },
  { href: '/campeonatos', label: 'Campeonatos' },
  { href: '/calendario', label: 'Calendario' },
  { href: '/live-timing', label: 'Live Timing' },
  { href: '/estadisticas', label: 'Estadísticas' },
  { href: '/inscripcion', label: 'Inscripción' },
  { href: '/admin', label: 'Admin' },
] as const;
