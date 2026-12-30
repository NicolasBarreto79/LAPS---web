export type Simulator = 'rFactor' | 'Automobilista';

export type RaceClass = 'C1' | 'C2' | 'Automobilista';

export type RegistrationClass = RaceClass | 'C1+C2';

export type HistoricalClass = 'C1' | 'C2';

export type ChampionshipStatus = 'active' | 'upcoming' | 'finished';

export type SubLeague = 'ROC League' | 'Silver League' | 'Turismo Promocional';

export type ResultCategory =
  | 'general'
  | 'roc_league'
  | 'silver_league'
  | 'copa_laps';

export type SessionType = 'final_1' | 'final_2' | 'sprint' | 'extra_larga';

export interface ManualResultEntry {
  id: string;
  position: number;
  pilotName: string;
  carModel: string;
  carNumber: number;
  totalTimeOrGap: string;
  bestLap: string;
  points: number;
  isFastestLap?: boolean;
}

export interface RaceSession {
  id: string;
  seasonCode: string;
  category: ResultCategory;
  raceClass: RaceClass;
  sessionType: SessionType;
  roundNumber: 1 | 2 | 3 | 4;
  raceDate: string; // YYYY-MM-DD
  circuit?: string;
  images: ResultImageItem[];
  manualResults: ManualResultEntry[];
  sanctionsImageUrl?: string;
  sanctionsText?: string;
  createdAt: string; // ISO string, newest first
}

export interface ResultRoundSession {
  id: string;
  sessionType: SessionType;
  images: ResultImageItem[];
  manualResults: ManualResultEntry[];
  createdAt: string;
}

export interface ResultRound {
  id: string;
  seasonCode: string;
  category: ResultCategory;
  raceClass: RaceClass;
  roundNumber: 1 | 2 | 3 | 4;
  raceDate: string; // YYYY-MM-DD
  circuit?: string;
  sanctionsImageUrl?: string;
  sanctionsText?: string;
  isPublished: boolean;
  publishedAt?: string;
  sessions: ResultRoundSession[];
  createdAt: string;
}

export type ResultSlotKey =
  | 'general_C1'
  | 'general_C2'
  | 'general_Automobilista'
  | 'roc_league_C1'
  | 'roc_league_C2'
  | 'roc_league_Automobilista'
  | 'silver_league_C1'
  | 'silver_league_C2'
  | 'silver_league_Automobilista'
  | 'copa_laps';

export interface ResultImageItem {
  label?: string;
  url: string;
}

export interface ResultCategoryEntry {
  images: ResultImageItem[];
  roundNumber: number;
  raceDate: string;
  sanctionsImageUrl?: string;
  sanctionsText?: string;
}

export type SanctionType =
  | 'time_penalty'
  | 'position_penalty'
  | 'grid_drop'
  | 'reprimand'
  | 'exclusion';

export type RegistrationStatus = 'pending_review' | 'approved' | 'rejected';

/** Unico metodo de pago permitido en L.A.P.S.: Transferencia Bancaria. */
export type PaymentMethod = 'transfer';

export type SkinChoice = 'league_extra' | 'custom_skin';

export interface ChampionshipRoundTable {
  roundNumber: 1 | 2 | 3 | 4;
  imageUrl: string;
  displayMode: ChampionshipDisplayMode;
  manualStandings: DriverStanding[];
  isPublished: boolean;
  updatedAt?: string;
}

export interface Championship {
  id: string;
  slug: string;
  name: string;
  seasonCode: string;
  simulator: Simulator;
  raceClass: RaceClass;
  status: ChampionshipStatus;
  raceDay: string;
  startDate: string;
  endDate: string;
  totalRounds: number;
  entryFeeArs: number;
  maxDrivers: number;
  description: string;
  rulesSummary: string[];
  isPublished?: boolean;
  publishedAt?: string;
  registrationOpen?: boolean;
  roundTables?: Partial<Record<1 | 2 | 3 | 4, ChampionshipRoundTable>>;
}

export interface DriverStanding {
  id: string;
  championshipId: string;
  raceClass: RaceClass;
  subLeague?: SubLeague;
  pilotName: string;
  carModel: string;
  carNumber: number;
  points: number;
  wins: number;
  podiums: number;
  fastestLaps: number;
  racesStarted: number;
}

export interface RaceRound {
  id: string;
  championshipId: string;
  roundNumber: number;
  name: string;
  circuit: string;
  raceClass: RaceClass;
  simulator: Simulator;
  raceDate: string;
  status: 'upcoming' | 'completed';
  fastestLapPilot?: string;
  fastestLapTime?: string;
  fastestLapNumber?: number;
  notes?: string;
}

export interface RaceResultRow {
  id: string;
  roundId: string;
  position: number;
  pilotName: string;
  carModel: string;
  carNumber: number;
  laps: number;
  totalTimeOrGap: string;
  bestLap: string;
  points: number;
  isFastestLap: boolean;
  hasPenalty: boolean;
}

export interface Sanction {
  id: string;
  roundId: string;
  pilotName: string;
  carNumber: number;
  sanctionType: SanctionType;
  penaltyDetail: string;
  reason: string;
  createdAt: string;
}

export interface HistoricalChampion {
  id: string;
  raceClass: HistoricalClass;
  league: SubLeague;
  seasonNumber: number;
  seasonLabel: string;
  year: number;
  championName: string;
  runnerUpName: string;
  thirdPlaceName?: string;
  notes?: string;
}

export interface HistoricalDriverStat {
  id: string;
  pilotName: string;
  winsC1: number;
  winsC2: number;
  winsAms: number;
  totalWins: number;
  titlesTp: number;
  titlesRoc: number;
  titlesSilver: number;
  totalTitles: number;
  appearancesC1?: number;
  appearancesC2?: number;
  appearancesAms?: number;
  totalAppearances?: number;
  activeSinceSeason: string;
}

export interface Registration {
  id: string;
  receiptCode: string;
  championshipId: string;
  championshipName: string;
  pilotName: string;
  email: string;
  whatsapp: string;
  simulator: Simulator;
  raceClass: RegistrationClass;
  carModel: string;
  carNumber: number;
  skinChoice?: SkinChoice;
  templatesEmailSent?: boolean;
  amountArs: number;
  paymentMethod: PaymentMethod;
  transferReference: string;
  receiptUrl: string | null;
  receiptFileName?: string;
  status: RegistrationStatus;
  adminNotes: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface CreateRegistrationInput {
  championshipId: string;
  championshipName: string;
  pilotName: string;
  email: string;
  whatsapp: string;
  simulator: Simulator;
  raceClass: RegistrationClass;
  carModel?: string;
  carNumber?: number | null;
  skinChoice: SkinChoice;
  amountArs: number;
  transferReference: string;
  receiptFile?: File | null;
}

export interface HomeBannerSlide {
  id: string;
  title: string;
  imageUrl: string;
  alt?: string;
  linkHref?: string;
  linkLabel?: string;
}

export interface SponsorItem {
  id: string;
  name: string;
  imageUrl: string;
  href?: string;
}

export interface UpcomingSeasonRound {
  roundNumber: number;
  dateLabel: string;
  circuit: string;
  notes?: string;
}

export interface UpcomingSeasonCard {
  id: string;
  title: string;
  seasonCode: string;
  simulator: Simulator;
  raceClass: RaceClass;
  modName: string;
  imageUrl: string;
  scheduleText: string;
  startDateLabel: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
  rounds: UpcomingSeasonRound[];
  isPublished: boolean;
}

export interface SiteContentSettings {
  currentSeason: string;
  tickerSeasonText: string;
  heroTitle: string;
  heroSubtitle: string;
  registrationSectionTitle: string;
  registrationSectionSubtitle: string;
  registrationBadge: string;
  registrationCardTitle: string;
  registrationCardDescription: string;
  registrationCtaLabel: string;
  youtubeTitle: string;
  youtubeSubtitle: string;
  liveTimingTitle: string;
  liveTimingSubtitle: string;
  liveTimingHeadline: string;
  liveTimingUrl: string;
  skinTemplatesRfactorUrl: string;
  skinTemplatesAmsUrl: string;
  bankAlias: string;
  bankCbu: string;
  bankHolder: string;
  bankName: string;
  whatsappNumber: string;
}

export type ChampionshipDisplayMode = 'image' | 'manual' | 'both';

export interface LapsStoreSnapshot {
  championships: Championship[];
  standings: DriverStanding[];
  rounds: RaceRound[];
  raceResults: RaceResultRow[];
  sanctions: Sanction[];
  historicalChampions: HistoricalChampion[];
  historicalDriverStats: HistoricalDriverStat[];
  registrations: Registration[];
  featuredYoutubeUrl: string;
  championshipTableImages: Record<RaceClass, string>;
  championshipTableRounds: Record<RaceClass, number>;
  championshipDisplayMode: Record<RaceClass, ChampionshipDisplayMode>;
  resultSlots: Record<ResultSlotKey, ResultCategoryEntry>;
  raceSessions: RaceSession[];
  resultRounds: ResultRound[];
  resultSeasons: string[];
  homeBanners: HomeBannerSlide[];
  sponsors: SponsorItem[];
  upcomingSeasons: UpcomingSeasonCard[];
  siteContent: SiteContentSettings;
}
