import { useStore } from './store';
import type { Lang } from '../types';
import { UZ } from './uz';
import { RU } from './ru';

/** Inglizcha birlik shakllari ({n} = 1). O'zbekchada son bilan so'z o'zgarmaydi. */
const ONE: Record<string, string> = {
  '{n} cards': '{n} card',
  '{n} terms': '{n} term',
  '{n} pairs': '{n} pair',
  '{n} pairs left': '{n} pair left',
  '{n} cards due for review': '{n} card due for review',
  '{n} cards added': '{n} card added',
  'Add {n} cards': 'Add {n} card',
  'You went through {n} cards': 'You went through {n} card',
  'Keep reviewing {n} terms': 'Keep reviewing {n} term',
};

export function tr(lang: Lang, s: string, p?: Record<string, string | number>): string {
  let out = lang === 'uz' ? UZ[s] ?? s : lang === 'ru' ? RU[s] ?? s : (p?.n === 1 && ONE[s]) || s;
  if (p) for (const k in p) out = out.split(`{${k}}`).join(String(p[k]));
  return out;
}

export function useT() {
  const lang = useStore((s) => s.lang);
  return (s: string, p?: Record<string, string | number>) => tr(lang, s, p);
}
