/** Havola yoki ulashish orqali ochilgan to'plam: kutubxonaga qo'shilmaydi, faqat xotirada turadi */
import { useSyncExternalStore } from 'react';
import type { StudySet } from '../types';

const sets = new Map<string, StudySet>();
const subs = new Set<() => void>();

export function putPreview(set: StudySet) {
  sets.set(set.id, set);
  subs.forEach((f) => f());
}
export const getPreview = (id?: string) => (id ? sets.get(id) : undefined);
export const usePreview = (id?: string) =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => getPreview(id),
    () => undefined
  );
