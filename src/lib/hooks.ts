import { useStore } from './store';

export const useSet = (id?: string) => useStore((s) => s.sets.find((x) => x.id === id));
export const useMe = () => useStore((s) => s.profile);
export const EMPTY: string[] = [];
