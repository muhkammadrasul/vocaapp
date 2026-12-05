import { useSyncExternalStore } from 'react';
import type { AppState, Card, Folder, Lang, MatchScore, Op, Prefs, Profile, StudySet, TestResult, Streak } from '../types';
import { seedSets } from './seed';
import { getPreview } from './preview';
import { learnAnswer } from './learn';
import { isExpired, isVirtual } from './library';
import { applyAnswer, speak, uid } from './study';

const KEY = 'studycards-v1';
export const COLORS = ['#4255ff', '#18ae79', '#ff8a3d', '#a64cff', '#ff5d8f', '#19b5d6'];

export const DEFAULT_PREFS: Prefs = {
  defFirst: false,
  shuffle: true,
  autoSpeak: false,
  showExample: false,
  speed: 1,
  sound: true, haptic: true,
  theme: 'dark',
  offline: true,
  learnShuffle: true,
  learnAudio: true,
  learnProgress: true,
  learnRetry: true,
};

export const GUEST: Profile = { id: 'guest', name: 'Guest', email: '', color: COLORS[0], guest: true };

function initial(lang?: Lang): AppState {
  let l: Lang = 'uz';
  try {
    const nav = navigator.language.toLowerCase();
    l = nav.startsWith('en') ? 'en' : nav.startsWith('ru') ? 'ru' : 'uz';
  } catch {
    /* ignore */
  }
  return {
    profile: GUEST,
    prefs: { ...DEFAULT_PREFS },
    lang: lang ?? l,
    sets: seedSets(),
    folders: [],
    progress: {},
    starred: {},
    tests: [],
    matches: [],
    blocksBest: {},
    blastBest: {},
    streak: { last: '', count: 0 },
    queue: [],
    lastSync: 0,
    synced: { sets: {}, folders: {}, cards: {}, marks: {}, shortcuts: {}, attempts: [] },
    syncError: '',
    favorites: [],
    studies: {},
    shortcuts: {},
    trash: [],
    drafts: {},
  };
}

function load(): AppState {
  if (typeof window === 'undefined') return initial(); // sahifa serverda tayyorlanayotganda
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      return { ...initial(), ...saved, prefs: { ...DEFAULT_PREFS, ...saved.prefs } };
    }
  } catch {
    /* ignore corrupt/blocked storage */
  }
  return initial();
}

/** Butunlay o'chirish: to'plam bilan birga natijalari ham ketadi */
function purge(s: AppState, ids: string[]): Partial<AppState> {
  if (!ids.length) return {};
  const gone = s.trash.filter((x) => ids.includes(x.set.id));
  const progress = { ...s.progress };
  gone.forEach((x) => [...x.set.cards, ...(x.set.removed ?? [])].forEach((c) => delete progress[c.id]));
  const studies = { ...s.studies };
  ids.forEach((id) => delete studies[id]);
  return {
    trash: s.trash.filter((x) => !ids.includes(x.set.id)),
    progress,
    studies,
    tests: s.tests.filter((t) => !ids.includes(t.setId)),
    matches: s.matches.filter((m) => !ids.includes(m.setId)),
    favorites: s.favorites.filter((id) => !ids.includes(id)),
    shortcuts: Object.fromEntries(Object.entries(s.shortcuts).map(([f, list]) => [f, list.filter((id) => !ids.includes(id))])),
  };
}

let state: AppState = load();
state = { ...state, ...purge(state, state.trash.filter((x) => isExpired(x.deletedAt)).map((x) => x.set.id)) };
const subs = new Set<() => void>();
let saveT: ReturnType<typeof setTimeout> | undefined;

function persist() {
  clearTimeout(saveT);
  saveT = setTimeout(writeNow, 250);
}
/** oxirgi yozish muvaffaqiyatli bo'ldimi (joy to'lgan yoki bloklangan bo'lishi mumkin) */
export let lastSaveOk = true;
function writeNow() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    lastSaveOk = true;
  } catch {
    lastSaveOk = false; // xotirada ishlashda davom etadi, foydalanuvchi ogohlantiriladi
  }
  hooks.saved(lastSaveOk);
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', writeNow);
  persist(); // save the seed data on first run so it is stable across reloads
}

export const getState = () => state;
export function update(fn: (s: AppState) => Partial<AppState>) {
  state = { ...state, ...fn(state) };
  persist();
  subs.forEach((f) => f());
}
export const subscribeStore = (f: () => void) => subscribe(f);
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export function useStore<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state), () => sel(state));
}

// cloud sync hook (set by cloud.ts) -------------------------------------------
export const hooks: { flush: () => void; saved: (ok: boolean) => void } = { flush: () => {}, saved: () => {} };

/** O'zgarish bo'ldi: sinxronlash rejalashtiriladi (nima yuborilishi holat izlaridan aniqlanadi) */
export function enqueue(_op: Op) {
  hooks.flush();
}

// helpers ------------------------------------------------------------------------
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function currentStreak(s: Streak): number {
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return s.last === dayKey() || s.last === dayKey(y) ? s.count : 0;
}

export function touchStreak() {
  const s = state.streak;
  const today = dayKey();
  if (s.last === today) return;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const count = s.last === dayKey(y) ? s.count + 1 : 1;
  update(() => ({ streak: { last: today, count, days: [...(s.days ?? []), today].slice(-60) } }));
  enqueue({ t: 'streak' });
}

// set CRUD -----------------------------------------------------------------------
export function saveSet(set: StudySet) {
  update((s) => ({
    sets: s.sets.some((x) => x.id === set.id) ? s.sets.map((x) => (x.id === set.id ? set : x)) : [set, ...s.sets],
  }));
  enqueue({ t: 'upsertSet', id: set.id });
}

export function newSetDraft(): StudySet {
  const p = state.profile;
  const now = Date.now();
  return {
    id: uid(),
    ownerId: p.id,
    ownerName: p.name,
    title: '',
    description: '',
    isPublic: false,
    folderId: null,
    termLang: 'en-US',
    cards: [],
    createdAt: now,
    updatedAt: now,
    lastOpened: now,
    lastTest: null,
  };
}

/** Yumshoq o'chirish: to'plam 30 kun "O'chirilganlar"da turadi */
export function deleteSet(id: string) {
  update((s) => {
    const set = s.sets.find((x) => x.id === id);
    if (!set) return {};
    const starred = { ...s.starred };
    delete starred[id];
    return {
      sets: s.sets.filter((x) => x.id !== id),
      starred,
      trash: [{ set, deletedAt: Date.now(), starred: s.starred[id] }, ...s.trash],
    };
  });
  enqueue({ t: 'deleteSet', id });
}

export function restoreSet(id: string) {
  const item = state.trash.find((x) => x.set.id === id);
  if (!item) return;
  update((s) => ({
    trash: s.trash.filter((x) => x.set.id !== id),
    sets: [item.set, ...s.sets],
    starred: item.starred ? { ...s.starred, [id]: item.starred } : s.starred,
  }));
  enqueue({ t: 'upsertSet', id });
}

export function purgeSet(id: string) {
  update((s) => purge(s, [id]));
}

export function toggleFavorite(id: string) {
  update((s) => ({ favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [id, ...s.favorites] }));
}

export function recordStudy(id: string) {
  if (isVirtual(id)) return;
  // ulashilgan yoki guruh to'plami: internetsiz ham ochilishi uchun kutubxonaga saqlanadi
  const preview = getPreview(id);
  if (preview && state.prefs.offline) saveExternal(preview);
  update((s) => ({ studies: { ...s.studies, [id]: (s.studies[id] ?? 0) + 1 } }));
}

export function setStatus(id: string, status: StudySet['status']) {
  const set = state.sets.find((x) => x.id === id);
  if (set) saveSet({ ...set, status, updatedAt: Date.now() });
}

export function addShortcut(folderId: string, setId: string) {
  update((s) => ({ shortcuts: { ...s.shortcuts, [folderId]: [...new Set([...(s.shortcuts[folderId] ?? []), setId])] } }));
}
export function removeShortcut(folderId: string, setId: string) {
  update((s) => ({ shortcuts: { ...s.shortcuts, [folderId]: (s.shortcuts[folderId] ?? []).filter((x) => x !== setId) } }));
}

export function saveDraft(key: string, set: StudySet) {
  update((s) => ({ drafts: { ...s.drafts, [key]: set } }));
}
/** Tugallanmagan yangi to'plam o'z o'rniga qo'yiladi: "Yaratish" bo'sh sahifadan boshlanadi */
export function parkNewDraft() {
  update((s) => {
    if (!s.drafts.new) return {};
    const { new: current, ...rest } = s.drafts;
    const drafts: Record<string, StudySet> = { ...rest, [`new-${uid()}`]: current };
    return { drafts };
  });
}
/** Ro'yxatdagi qoralamani davom ettirish uchun muharrir o'rniga qaytaradi */
export function resumeDraft(key: string) {
  const picked = state.drafts[key];
  if (!picked || key === 'new') return;
  parkNewDraft();
  update((s) => {
    const drafts: Record<string, StudySet> = { ...s.drafts, new: picked };
    delete drafts[key];
    return { drafts };
  });
}
export function clearDraft(key: string) {
  update((s) => {
    if (!s.drafts[key]) return {};
    const drafts = { ...s.drafts };
    delete drafts[key];
    return { drafts };
  });
}

/** So'zi tubdan o'zgargan kartalar uchun eski natijani tozalash */
export function resetProgress(cards: Card[]) {
  update((s) => {
    const progress = { ...s.progress };
    cards.forEach((c) => delete progress[c.id]);
    return { progress };
  });
}

export function duplicateSet(id: string): string | null {
  const s = state.sets.find((x) => x.id === id);
  if (!s) return null;
  const now = Date.now();
  const copy: StudySet = {
    ...s,
    id: uid(),
    ownerId: state.profile.id,
    ownerName: state.profile.name,
    title: s.title + ' (copy)',
    isPublic: false,
    external: false,
    status: undefined,
    removed: undefined,
    createdAt: now,
    updatedAt: now,
    lastOpened: now,
    lastTest: null,
    cards: s.cards.map((c) => ({ ...c, id: uid() })),
  };
  saveSet(copy);
  return copy.id;
}

export function touchOpened(id: string) {
  update((s) => ({ sets: s.sets.map((x) => (x.id === id ? { ...x, lastOpened: Date.now() } : x)) }));
}

export function saveExternal(set: StudySet) {
  if (state.sets.some((x) => x.id === set.id)) return;
  update((s) => ({ sets: [{ ...set, external: true, lastOpened: Date.now(), lastTest: null }, ...s.sets] }));
}

export function removeExternal(id: string) {
  update((s) => ({ sets: s.sets.filter((x) => x.id !== id) }));
}

// study events -------------------------------------------------------------------
export function recordAnswer(cardId: string, ok: boolean) {
  update((s) => ({ progress: { ...s.progress, [cardId]: applyAnswer(s.progress[cardId], ok) } }));
  touchStreak();
  enqueue({ t: 'progress', ids: [cardId] });
}

/** Learn: qo'shimcha ravishda ketma-ket to'g'ri javoblar sanaladi */
export function recordLearn(cardId: string, ok: boolean): number {
  const next = learnAnswer(state.progress[cardId], ok);
  update((s) => ({ progress: { ...s.progress, [cardId]: next } }));
  touchStreak();
  enqueue({ t: 'progress', ids: [cardId] });
  return next.streak ?? 0;
}

export function setPrefs(p: Partial<Prefs>) {
  update((s) => ({ prefs: { ...s.prefs, ...p } }));
}

/** Inglizcha talaffuz, foydalanuvchi tanlagan tezlikda */
export const say = (text: string, lang: string) => speak(text, lang, state.prefs.speed);

/** Flashcards: "know" pushes a card up a box, "still learning" resets it. */
export const markCard = recordAnswer;

export function toggleStar(fromSet: string, cardId: string) {
  // yig'ma to'plamlarda (qiyin, yulduzchali) belgi kartaning asl to'plamiga yoziladi
  const setId = isVirtual(fromSet) ? state.sets.find((s) => s.cards.some((c) => c.id === cardId))?.id : fromSet;
  if (!setId) return;
  update((s) => {
    const cur = s.starred[setId] ?? [];
    return { starred: { ...s.starred, [setId]: cur.includes(cardId) ? cur.filter((x) => x !== cardId) : [...cur, cardId] } };
  });
}

export function saveTest(setId: string, score: number, total: number, extra: { right?: number; wrong?: number; ms?: number } = {}) {
  const r: TestResult = { id: uid(), setId, score, total, at: Date.now(), ...extra };
  update((s) => ({
    tests: [r, ...s.tests].slice(0, 200),
    sets: s.sets.map((x) => (x.id === setId ? { ...x, lastTest: total ? Math.round((score / total) * 100) : 0 } : x)),
  }));
  touchStreak();
  if (!isVirtual(setId)) enqueue({ t: 'test', id: r.id });
}

export function saveMatch(setId: string, ms: number, pairs: number) {
  const r: MatchScore = { id: uid(), setId, ms, at: Date.now(), name: state.profile.name, pairs };
  update((s) => ({ matches: [r, ...s.matches].slice(0, 300) }));
  touchStreak();
  if (!isVirtual(setId)) enqueue({ t: 'match', id: r.id });
}

export function saveBest(kind: 'blocks' | 'blast', setId: string, score: number) {
  const key = kind === 'blocks' ? 'blocksBest' : 'blastBest';
  update((s) => ({ [key]: { ...s[key], [setId]: Math.max(score, s[key][setId] ?? 0) } } as Partial<AppState>));
  touchStreak();
}

// folders ------------------------------------------------------------------------
export function togglePin(id: string) {
  update((s) => ({ pinned: s.pinned?.includes(id) ? s.pinned.filter((x) => x !== id) : [...(s.pinned ?? []), id] }));
}
export function addFolder(name: string) {
  const f: Folder = { id: uid(), name };
  update((s) => ({ folders: [...s.folders, f] }));
  enqueue({ t: 'folder', id: f.id });
}
export function deleteFolder(id: string) {
  update((s) => ({
    shortcuts: Object.fromEntries(Object.entries(s.shortcuts).filter(([f]) => f !== id)),
    folders: s.folders.filter((f) => f.id !== id),
    sets: s.sets.map((x) => (x.folderId === id ? { ...x, folderId: null } : x)),
  }));
  enqueue({ t: 'deleteFolder', id });
}
export function moveToFolder(setId: string, folderId: string | null) {
  const s = state.sets.find((x) => x.id === setId);
  if (s) saveSet({ ...s, folderId, updatedAt: Date.now() });
}

// profile ------------------------------------------------------------------------
export function setProfile(p: Partial<Profile>) {
  update((s) => ({ profile: { ...s.profile, ...p } }));
}
export function setLang(lang: Lang) {
  update(() => ({ lang }));
}
/** Wipe everything except language; used on sign-out and "reset data". */
export function resetLocal() {
  const lang = state.lang;
  state = initial(lang);
  persist();
  subs.forEach((f) => f());
}
