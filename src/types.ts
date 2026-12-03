export type Lang = 'uz' | 'en';

export interface Card {
  id: string;
  term: string;
  def: string;
  image?: string;
  /** ixtiyoriy misol gap */
  example?: string;
}

export interface StudySet {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  description: string;
  isPublic: boolean;
  folderId: string | null;
  termLang: string;
  cards: Card[];
  createdAt: number;
  updatedAt: number;
  lastOpened: number;
  lastTest: number | null;
  /** a public set saved from someone else */
  external?: boolean;
}

export interface Progress {
  box: number;
  next: number;
  right: number;
  wrong: number;
  /** Learn: ketma-ket to'g'ri javoblar (3 tadan boshlab o'zlashtirilgan) */
  streak?: number;
}

export interface TestResult {
  id: string;
  setId: string;
  score: number;
  total: number;
  at: number;
}

export interface MatchScore {
  id: string;
  setId: string;
  ms: number;
  at: number;
  name: string;
  /** nechta juft bilan o'ynalgan (eski yozuvlarda 6) */
  pairs?: number;
}

export interface Folder {
  id: string;
  name: string;
}

export interface Profile {
  id: string;
  name: string;
  email: string;
  color: string;
  guest: boolean;
}

export interface Streak {
  last: string;
  count: number;
}

export type Op =
  | { t: 'upsertSet'; id: string; tries?: number }
  | { t: 'deleteSet'; id: string; tries?: number }
  | { t: 'progress'; ids: string[]; tries?: number }
  | { t: 'test'; id: string; tries?: number }
  | { t: 'match'; id: string; tries?: number }
  | { t: 'streak'; tries?: number }
  | { t: 'folder'; id: string; tries?: number }
  | { t: 'deleteFolder'; id: string; tries?: number };

/** Barcha to'plamlar uchun umumiy sozlamalar */
export interface Prefs {
  defFirst: boolean;
  shuffle: boolean;
  autoSpeak: boolean;
  showExample: boolean;
  /** ovoz tezligi: 0.5 - 1.5 */
  speed: number;
  sound: boolean;
  learnShuffle: boolean;
  learnAudio: boolean;
  learnProgress: boolean;
  learnRetry: boolean;
}

export interface AppState {
  profile: Profile;
  prefs: Prefs;
  lang: Lang;
  sets: StudySet[];
  folders: Folder[];
  progress: Record<string, Progress>;
  starred: Record<string, string[]>;
  tests: TestResult[];
  matches: MatchScore[];
  blocksBest: Record<string, number>;
  blastBest: Record<string, number>;
  streak: Streak;
  queue: Op[];
  lastSync: number;
}
