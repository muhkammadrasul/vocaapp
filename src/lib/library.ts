/** To'plamlar va Library qoidalari (ekrandan mustaqil, testda tekshiriladi) */
import type { Card, Progress, StudySet } from '../types';
import { isMastered } from './learn.ts';
import { norm } from './study.ts';

export const LEVELS: [string, string][] = [
  ['', 'Not specified'],
  ['a1', 'Beginner / A1'],
  ['a2', 'Elementary / A2'],
  ['b1', 'Intermediate / B1'],
  ['b2', 'Upper-Intermediate / B2'],
  ['c1', 'Advanced / C1'],
  ['c2', 'Proficiency / C2'],
];
export const CATEGORIES = [
  'English', 'General English', 'Vocabulary', 'Grammar', 'IELTS', 'CEFR', 'Business English', 'Travel English',
  'Academic English', 'Phrasal Verbs', 'Idioms', 'Other languages',
];
export const levelLabel = (level: string | undefined) => LEVELS.find(([k]) => k === level && k)?.[1];

export const isArchived = (s: StudySet) => s.status === 'archived';
export const isDraft = (s: StudySet) => s.status === 'draft';
/** O'rganish ro'yxatlarida ko'rinadigan to'plamlar (qoralama va arxiv emas) */
export const isActive = (s: StudySet) => !isArchived(s) && !isDraft(s);

// ---------- virtual to'plamlar ----------
export const VIRTUAL_IDS = ['difficult', 'starred'] as const;
export type VirtualId = (typeof VIRTUAL_IDS)[number];
export const isVirtual = (id: string | undefined): id is VirtualId => !!id && (VIRTUAL_IDS as readonly string[]).includes(id);

/** Qiyin so'z: kamida 2 marta xato qilingan va hali o'zlashtirilmagan */
export const isDifficult = (p: Progress | undefined) => !!p && p.wrong >= 2 && !isMastered(p);

export function virtualCards(id: VirtualId, sets: StudySet[], progress: Record<string, Progress>, starred: Record<string, string[]>): Card[] {
  const seen = new Set<string>();
  const out: Card[] = [];
  for (const s of sets.filter(isActive)) {
    for (const c of s.cards) {
      const wanted = id === 'difficult' ? isDifficult(progress[c.id]) : (starred[s.id]?.includes(c.id) ?? false);
      if (wanted && !seen.has(c.id)) {
        seen.add(c.id);
        out.push(c);
      }
    }
  }
  if (id === 'difficult') out.sort((a, b) => progress[b.id].wrong - progress[a.id].wrong);
  return out;
}

// ---------- qidiruv va saralash ----------
/** Nom, tavsif, so'zlar, muallif va teglar bo'yicha */
export function matchesQuery(s: StudySet, q: string): boolean {
  const want = norm(q);
  if (!want) return true;
  const hay = [s.title, s.description, s.ownerName, ...(s.tags ?? []), s.category ?? '', ...s.cards.flatMap((c) => [c.term, c.def])];
  return hay.some((x) => norm(x).includes(want));
}

export type SortBy = 'opened' | 'created' | 'alpha' | 'studied';
export function sortSets(sets: StudySet[], by: SortBy, studies: Record<string, number>): StudySet[] {
  const list = [...sets];
  if (by === 'alpha') return list.sort((a, b) => a.title.localeCompare(b.title));
  if (by === 'created') return list.sort((a, b) => b.createdAt - a.createdAt);
  if (by === 'studied') return list.sort((a, b) => (studies[b.id] ?? 0) - (studies[a.id] ?? 0) || b.lastOpened - a.lastOpened);
  return list.sort((a, b) => b.lastOpened - a.lastOpened);
}

/** Avtomatik papkalar: daraja va kategoriya bo'yicha guruhlar */
export function autoGroups(sets: StudySet[]): { key: string; label: string; ids: string[] }[] {
  const groups: { key: string; label: string; ids: string[] }[] = [];
  const add = (key: string, label: string, id: string) => {
    const g = groups.find((x) => x.key === key);
    if (g) g.ids.push(id);
    else groups.push({ key, label, ids: [id] });
  };
  for (const s of sets.filter(isActive)) {
    const level = levelLabel(s.level);
    if (level) add('level:' + s.level, level, s.id);
    if (s.category) add('cat:' + s.category, s.category, s.id);
  }
  const order = (k: string) => (k.startsWith('level:') ? 0 : 1);
  return groups.sort((a, b) => order(a.key) - order(b.key) || a.key.localeCompare(b.key));
}

// ---------- tahrirlash ----------
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}
const similarity = (a: string, b: string) => {
  const x = norm(a), y = norm(b);
  const len = Math.max(x.length, y.length);
  return len ? 1 - distance(x, y) / len : 1;
};
/** So'z yoki tarjima boshqa so'zga aylangan (shunchaki imlo tuzatilmagan) */
export const isSubstantialChange = (before: Card, after: Card) => similarity(before.term, after.term) < 0.6 || similarity(before.def, after.def) < 0.5;

/** Bir to'plamda takrorlangan so'zlar */
export function duplicateTerms(cards: Card[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const c of cards) {
    const key = norm(c.term);
    if (!key) continue;
    if (seen.has(key)) dup.add(c.term.trim());
    seen.add(key);
  }
  return [...dup];
}

export const parseTags = (text: string) => [...new Set(text.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean))].slice(0, 10);

export const TRASH_DAYS = 30;
export const trashDaysLeft = (deletedAt: number, now = Date.now()) => Math.max(0, TRASH_DAYS - Math.floor((now - deletedAt) / 86_400_000));
export const isExpired = (deletedAt: number, now = Date.now()) => now - deletedAt >= TRASH_DAYS * 86_400_000;
