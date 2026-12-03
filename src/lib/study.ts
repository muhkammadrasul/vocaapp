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
  const cur = p ?? { box: 0, next: 0, right: 0, wrong: 0 };
  if (ok) {
    const box = Math.min(MAX_BOX, cur.box + 1);
    return { box, next: now + BOX_MS[box], right: cur.right + 1, wrong: cur.wrong };
  }
  return { box: Math.max(0, cur.box - 2), next: now, right: cur.right, wrong: cur.wrong + 1 };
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
export function mcOptions(set: StudySet, card: Card, n = 4): Card[] {
  const others = shuffle(set.cards.filter((c) => c.id !== card.id && c.def !== card.def)).slice(0, n - 1);
  return shuffle([card, ...others]);
}

export type TQKind = 'mc' | 'tf' | 'wr';
export interface TQ {
  id: string;
  kind: TQKind;
  cardId: string;
  options?: string[]; // card ids (mc)
  shownDefId?: string; // tf
  truth?: boolean; // tf
}
export interface TestConfig {
  count: number;
  mc: boolean;
  tf: boolean;
  wr: boolean;
  match: boolean;
}
export interface BuiltTest {
  qs: TQ[];
  matchIds: string[];
  matchDefOrder: string[];
}

export function buildTest(set: StudySet, cfg: TestConfig): BuiltTest {
  const kinds: TQKind[] = [];
  if (cfg.mc && set.cards.length >= 2) kinds.push('mc');
  if (cfg.tf && set.cards.length >= 2) kinds.push('tf');
  if (cfg.wr) kinds.push('wr');
  if (!kinds.length) kinds.push('wr');
  const pool = shuffle(set.cards).slice(0, Math.min(cfg.count, set.cards.length));
  const qs: TQ[] = pool.map((c, i) => {
    const kind = kinds[i % kinds.length];
    if (kind === 'mc') return { id: uid(), kind, cardId: c.id, options: mcOptions(set, c).map((x) => x.id) };
    if (kind === 'tf') {
      const truth = Math.random() < 0.5;
      const other = shuffle(set.cards.filter((x) => x.id !== c.id && x.def !== c.def))[0];
      return { id: uid(), kind, cardId: c.id, truth: truth || !other, shownDefId: truth || !other ? c.id : other.id };
    }
    return { id: uid(), kind, cardId: c.id };
  });
  let matchIds: string[] = [];
  if (cfg.match && set.cards.length >= 3) matchIds = shuffle(set.cards).slice(0, Math.min(5, set.cards.length)).map((c) => c.id);
  return { qs, matchIds, matchDefOrder: shuffle(matchIds) };
}

// ---------- bulk import ----------
export function parseBulk(text: string): { term: string; def: string }[] {
  const out: { term: string; def: string }[] = [];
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
    if (parts && parts[0].trim() && parts[1]?.trim()) out.push({ term: parts[0].trim(), def: parts[1].trim() });
  }
  return out;
}

// ---------- speech ----------
export function speak(text: string, lang: string) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang || 'en-US';
    speechSynthesis.cancel();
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
