export type Lang = 'uz' | 'en' | 'ru';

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
  /** boshqaning ommaviy to'plami: muallif rasmi */
  ownerPhoto?: string;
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
  /** muqova rasmi (kichraytirilgan data URL) */
  cover?: string;
  /** tarjima tili, masalan uz-UZ */
  defLang?: string;
  level?: string;
  category?: string;
  tags?: string[];
  /** yo'q bo'lsa — nashr qilingan */
  status?: 'draft' | 'published' | 'archived';
  /** ommaviy to'plamdan nusxa olishga ruxsat (yo'q bo'lsa — ruxsat) */
  allowCopy?: boolean;
  /** muharrirda o'chirilgan kartalar, 30 kun tiklash mumkin */
  removed?: (Card & { removedAt: number })[];
}

export interface TrashItem {
  set: StudySet;
  deletedAt: number;
  starred?: string[];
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
  right?: number;
  wrong?: number;
  ms?: number;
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
  /** hisob rasmi: o'zi yuklagani, bo'lmasa Google'dagi */
  photo?: string;
}

export interface Streak {
  last: string;
  count: number;
  /** so'nggi o'qilgan kunlar (yutuqlar taqvimi) */
  days?: string[];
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
  /** to'g'ri/xato javobda titrash (qo'llaydigan telefonlarda) */
  haptic: boolean;
  theme: 'system' | 'light' | 'dark';
  /** ulashilgan va guruh to'plamlarini o'rganganda qurilmaga saqlash */
  offline: boolean;
  learnShuffle: boolean;
  learnAudio: boolean;
  learnProgress: boolean;
  learnRetry: boolean;
}

/** Oxirgi sinxronlangan holat izlari */
export interface SyncMarks {
  sets: Record<string, string>;
  folders: Record<string, string>;
  cards: Record<string, string>;
  marks: Record<string, string>;
  shortcuts: Record<string, string>;
  attempts: string[];
}

export interface AppState {
  synced: SyncMarks;
  /** oxirgi sinxron xatosi (tarjima kaliti), bo'sh = hammasi joyida */
  syncError: string;
  /** kirmasdan, mehmon sifatida foydalanishni tanlagan */
  guestMode?: boolean;
  /** yon menyuga qadalgan jildlar (shu qurilmada) */
  pinned?: string[];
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
  /** sevimli to'plamlar */
  favorites: string[];
  /** to'plam necha marta o'rganilgan */
  studies: Record<string, number>;
  /** papka -> yorliq qilingan to'plamlar */
  shortcuts: Record<string, string[]>;
  trash: TrashItem[];
  /** muharrirdagi saqlanmagan o'zgarishlar ('new' yoki to'plam id) */
  drafts: Record<string, StudySet>;
}
