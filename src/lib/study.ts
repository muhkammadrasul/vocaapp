import type { Card, Progress, StudySet } from '../types';

export const uid = (): string => {
  try {
    return crypto.randomUUID();
  } catch {
    return 'x' + Math.random().toString(16).slice(2) + Date.now().toString(16);
  }
};

export const shuffle = <T,>(a: T[]): T[] => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

/** Lower-case, strip diacritics/punctuation so "o'qituvchi" == "oqituvchi" */
export const norm = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['‘’`ʻʼ]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Accepts the whole definition or any alternative separated by "/" or ";" (parentheses optional). */
export function isAnswerCorrect(input: string, def: string): boolean {
  const a = norm(input);
  if (!a) return false;
  if (a === norm(def)) return true;
  const alts = def
    .split(/[\/;]/)
    .flatMap((p) => [p, p.replace(/\([^)]*\)/g, '')])
    .map(norm)
    .filter(Boolean);
  return alts.includes(a);
}

// ---------- Leitner spaced repetition ----------
const DAY = 86_400_000;
export const BOX_MS = [0, 10 * 60_000, DAY, 3 * DAY, 7 * DAY, 21 * DAY];
export const MAX_BOX = BOX_MS.length - 1;

export function applyAnswer(p: Progress | undefined, ok: boolean, now = Date.now()): Progress {
  const cur: Progress = p ?? { box: 0, next: 0, right: 0, wrong: 0 };
  if (ok) {
    const box = Math.min(MAX_BOX, cur.box + 1);
    return { ...cur, box, next: now + BOX_MS[box], right: cur.right + 1 };
  }
  // xato har qanday rejimda Learn'dagi ketma-ketlikni uzadi
  return { ...cur, box: Math.max(0, cur.box - 2), next: now, wrong: cur.wrong + 1, ...(cur.streak === undefined ? {} : { streak: 0 }) };
}

export type Status = 'new' | 'learning' | 'know';
export function cardStatus(p?: Progress): Status {
  if (!p || p.right + p.wrong === 0) return 'new';
  return p.box >= 3 ? 'know' : 'learning';
}
export const isDue = (p: Progress | undefined, now = Date.now()) => !p || p.next <= now;

export function setCounts(set: StudySet, progress: Record<string, Progress>) {
  let n = 0,
    l = 0,
    k = 0;
  for (const c of set.cards) {
    const s = cardStatus(progress[c.id]);
    if (s === 'new') n++;
    else if (s === 'learning') l++;
    else k++;
  }
  return { new: n, learning: l, know: k };
}

// ---------- questions ----------
/** td: so'z -> tarjima, dt: tarjima -> so'z */
export type Dir = 'td' | 'dt';
export const promptOf = (c: Card, dir: Dir) => (dir === 'td' ? c.term : c.def);
export const answerOf = (c: Card, dir: Dir) => (dir === 'td' ? c.def : c.term);

/** To'g'ri karta va undan javobi farq qiladigan (takrorlanmas) chalg'ituvchilar */
export function mcOptions(set: StudySet, card: Card, n = 4, dir: Dir = 'td'): Card[] {
  const seen = new Set([norm(answerOf(card, dir))]);
  const others: Card[] = [];
  for (const c of shuffle(set.cards)) {
    const key = norm(answerOf(c, dir));
    if (others.length >= n - 1 || c.id === card.id || seen.has(key)) continue;
    seen.add(key);
    others.push(c);
  }
  return shuffle([card, ...others]);
}

// ---------- fill in the blank ----------
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Misol gapda so'z o'rniga bo'sh joy; so'z gapda bo'lmasa null */
export function blankSentence(example: string | undefined, term: string): string | null {
  if (!example || !term.trim()) return null;
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])${esc(term.trim())}(?![\\p{L}\\p{N}])`, 'giu');
  if (!re.test(example)) return null;
  return example.replace(re, '$1_____');
}

/** "window" -> "w _ _ _ _ w": har so'zning bosh va oxirgi harfi qoladi */
export function maskWord(term: string): string {
  return term
    .trim()
    .split(/\s+/)
    .map((w) => [...w].map((ch, i, all) => (i === 0 || (i === all.length - 1 && all.length > 2) || !/[\p{L}\p{N}]/u.test(ch) ? ch : '_')).join(' '))
    .join('   ');
}

// ---------- test ----------
export type TQKind = 'mc' | 'tf' | 'wr' | 'fb';
/** Qiyinlik savol turiga qarab: oson 1, o'rta 2, qiyin 3 ball */
export const POINTS: Record<TQKind | 'match', number> = { mc: 1, tf: 1, match: 2, wr: 3, fb: 3 };
const MATCH_GROUP = 5;

export interface TQ {
  id: string;
  kind: TQKind;
  cardId: string;
  dir: Dir;
  options?: string[]; // card ids (mc)
  shownId?: string; // tf: ko'rsatilgan javob qaysi kartaniki
  truth?: boolean; // tf
}
export interface TestConfig {
  count: number;
  mc: boolean;
  tf: boolean;
  wr: boolean;
  fb: boolean;
  match: boolean;
  dir: Dir | 'both';
  /** daqiqa; 0 = cheklovsiz */
  minutes: number;
}
export interface BuiltTest {
  qs: TQ[];
  matchIds: string[];
  matchOrder: string[];
  matchDir: Dir;
}

const pickDir = (d: Dir | 'both'): Dir => (d === 'both' ? (Math.random() < 0.5 ? 'td' : 'dt') : d);

/** `onlyIds` berilsa, savollar faqat shu kartalardan (xatolarni qayta ishlash) */
export function buildTest(set: StudySet, cfg: TestConfig, onlyIds?: string[]): BuiltTest {
  const source = onlyIds ? set.cards.filter((c) => onlyIds.includes(c.id)) : set.cards;
  const pool = shuffle(source).slice(0, Math.max(1, Math.min(cfg.count, source.length)));
  const kinds: TQKind[] = [];
  if (cfg.mc && set.cards.length >= 2) kinds.push('mc');
  if (cfg.tf && set.cards.length >= 2) kinds.push('tf');
  if (cfg.wr) kinds.push('wr');
  if (cfg.fb) kinds.push('fb');

  // moslash savollari umumiy sondan ajratiladi (kamida 2 ta juft bo'lsa)
  let matchN = 0;
  if (cfg.match && pool.length >= 2) {
    matchN = kinds.length ? Math.min(MATCH_GROUP, Math.max(2, Math.round(pool.length / (kinds.length + 1)))) : pool.length;
  }
  if (!kinds.length && matchN < pool.length) kinds.push('wr');
  const matchIds = pool.slice(pool.length - matchN).map((c) => c.id);

  const qs: TQ[] = pool.slice(0, pool.length - matchN).map((c, i) => {
    const kind = kinds[i % kinds.length];
    const dir: Dir = kind === 'fb' ? 'dt' : pickDir(cfg.dir);
    const base = { id: uid(), kind, cardId: c.id, dir };
    if (kind === 'mc') return { ...base, options: mcOptions(set, c, 4, dir).map((x) => x.id) };
    if (kind === 'tf') {
      const other = shuffle(set.cards.filter((x) => x.id !== c.id && norm(answerOf(x, dir)) !== norm(answerOf(c, dir))))[0];
      const truth = Math.random() < 0.5 || !other;
      return { ...base, truth, shownId: truth ? c.id : other.id };
    }
    return base;
  });
  return { qs, matchIds, matchOrder: shuffle(matchIds), matchDir: pickDir(cfg.dir) };
}

// ---------- bulk import ----------
export function parseBulk(text: string): { term: string; def: string; example?: string }[] {
  const out: { term: string; def: string; example?: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    let parts: string[] | null = null;
    if (line.includes('\t')) parts = line.split('\t');
    else {
      for (const sep of [' - ', ' — ', ' – ', ' = ', ': ', ' : ', ';', ',']) {
        const i = line.indexOf(sep);
        if (i > 0) {
          parts = [line.slice(0, i), line.slice(i + sep.length)];
          break;
        }
      }
    }
    if (parts && parts[0].trim() && parts[1]?.trim()) {
      const example = line.includes('\t') ? parts[2]?.trim() : undefined;
      out.push({ term: parts[0].trim(), def: parts[1].trim(), ...(example ? { example } : {}) });
    }
  }
  return out;
}

// ---------- speech ----------
/** Talaffuz faqat inglizcha to'plamlar uchun (PDF) */
export const canSpeak = (lang: string) => (lang || 'en-US').toLowerCase().startsWith('en');

export function speak(text: string, lang: string, rate = 1) {
  if (!canSpeak(lang)) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = rate;
    const voice = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-') === 'en-US');
    if (voice) u.voice = voice;
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    speechSynthesis.resume();
    speechSynthesis.speak(u);
  } catch {
    /* unsupported */
  }
}

export const LANGS: [string, string][] = [
  ['en-US', 'English'],
  ['uz-UZ', "O'zbek"],
  ['ru-RU', 'Русский'],
  ['tr-TR', 'Türkçe'],
  ['de-DE', 'Deutsch'],
  ['fr-FR', 'Français'],
  ['es-ES', 'Español'],
  ['ar-SA', 'العربية'],
  ['zh-CN', '中文'],
];

/** Match: juftlar soni ekran balandligiga qarab, vaqt chegarasi har juftga 15 soniya */
export const matchPairs = (cards: number, height: number) => Math.min(cards, height < 700 ? 4 : height >= 950 ? 9 : 6);
export const matchLimit = (pairs: number) => pairs * 15_000;

export function fmtTime(ms: number) {
  return (ms / 1000).toFixed(1) + 's';
}

/** Downscale an image file to a small JPEG data URL so it fits in local storage. */
export function fileToDataUrl(file: File, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('read failed'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('image failed'));
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(fr.result);
    };
    fr.readAsDataURL(file);
  });
}
