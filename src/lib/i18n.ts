import { useStore } from './store';
import type { Lang } from '../types';
import { UZ } from './uz';

export function tr(lang: Lang, s: string, p?: Record<string, string | number>): string {
  let out = lang === 'uz' ? UZ[s] ?? s : s;
  if (p) for (const k in p) out = out.split(`{${k}}`).join(String(p[k]));
  return out;
}

export function useT() {
  const lang = useStore((s) => s.lang);
  return (s: string, p?: Record<string, string | number>) => tr(lang, s, p);
}
