import { useMemo, useState } from 'react';
import type { AppState, StudySet } from '../types';
import { isVirtual, virtualCards, VirtualId } from './library';
import { getState, useStore } from './store';
import { useT } from './i18n';
import { usePreview } from './preview';

const TITLES: Record<VirtualId, string> = { difficult: 'Difficult words', starred: 'Starred words' };

// yig'ma to'plam holat o'zgarmaguncha bitta obyekt bo'lib qaytishi kerak (aks holda cheksiz qayta chizish)
const cache = new Map<VirtualId, { deps: unknown[]; set: StudySet }>();

function virtualSet(s: AppState, id: VirtualId): StudySet {
  const deps = [s.sets, s.progress, s.starred];
  const hit = cache.get(id);
  if (hit && hit.deps.every((d, i) => d === deps[i])) return hit.set;
  const set: StudySet = {
    id,
    ownerId: s.profile.id,
    ownerName: s.profile.name,
    title: TITLES[id],
    description: '',
    isPublic: false,
    folderId: null,
    termLang: 'en-US',
    cards: virtualCards(id, s.sets, s.progress, s.starred),
    createdAt: 0,
    updatedAt: 0,
    lastOpened: 0,
    lastTest: null,
  };
  cache.set(id, { deps, set });
  return set;
}

const find = (s: AppState, id?: string) => (isVirtual(id) ? virtualSet(s, id) : s.sets.find((x) => x.id === id));

/** To'plam (haqiqiy yoki yig'ma); nomi yig'ma to'plamda tarjima qilinadi */
export const useSet = (id?: string): StudySet | undefined => {
  const t = useT();
  const saved = useStore((s) => find(s, id));
  const preview = usePreview(id);
  const set = saved ?? preview;
  return set && isVirtual(set.id) ? { ...set, title: t(set.title) } : set;
};

/**
 * O'rganish ekranlari uchun: yig'ma to'plam ekran ochilgandagi holicha qotiriladi,
 * aks holda so'z o'zlashtirilishi bilan ro'yxatdan yo'qolib, savol "o'rtada" o'chib ketardi.
 */
export function useStudySet(id: string): StudySet | undefined {
  const live = useSet(id);
  const t = useT();
  const [frozen] = useState(() => (isVirtual(id) ? virtualSet(getState(), id) : undefined));
  return frozen ? { ...frozen, title: t(frozen.title) } : live;
}

export const useMe = () => useStore((s) => s.profile);
export const EMPTY: string[] = [];

/** Shu to'plamda yulduzcha qo'yilgan kartalar (yig'ma to'plamda — hamma to'plamdan) */
export function useStarred(id: string): string[] {
  const all = useStore((s) => s.starred);
  return useMemo(() => (isVirtual(id) ? Object.values(all).flat() : (all[id] ?? EMPTY)), [all, id]);
}
