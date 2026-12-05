/**
 * Sinxronlash qoidalari (tarmoqsiz, testda tekshiriladi).
 * Har bir narsaning oxirgi sinxronlangan "izi" saqlanadi: shunga qarab nima o'zgargani, nima o'chirilgani
 * va qaysi tomonda o'zgargani aniqlanadi. Shu sabab o'chirilgan to'plam boshqa qurilmadan qayta tiklanmaydi.
 */
import type { AppState, Card, Folder, Progress, StudySet, SyncMarks } from '../types';

export const emptyMarks = (): SyncMarks => ({ sets: {}, folders: {}, cards: {}, marks: {}, shortcuts: {}, attempts: [] });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID.test(s);
const SEED_TIME = 1_700_000_000_000;

export function hash(value: unknown): string {
  const s = JSON.stringify(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36) + '.' + s.length;
}

/**
 * Mehmon ma'lumotini hisobga o'tkazadi. Tegilmagan namuna to'plamlar olib tashlanadi;
 * UUID bo'lmagan id'lar (namunalar) yangisiga almashtiriladi — baza faqat UUID qabul qiladi.
 */
export function adopt(s: AppState, userId: string, userName: string, newId: () => string): Partial<AppState> {
  const ids = new Map<string, string>();
  const map = (id: string) => {
    if (isUuid(id)) return id;
    if (!ids.has(id)) ids.set(id, newId());
    return ids.get(id)!;
  };
  const untouched = (x: StudySet) => x.id.startsWith('seed-') && x.updatedAt === SEED_TIME && !x.cards.some((c) => s.progress[c.id] || s.starred[x.id]?.includes(c.id));
  const dropped = new Set(s.sets.filter(untouched).map((x) => x.id));
  const own = (x: StudySet): StudySet =>
    x.external || x.ownerId !== 'guest'
      ? x
      : { ...x, id: map(x.id), ownerId: userId, ownerName: userName, cards: x.cards.map((c) => ({ ...c, id: map(c.id) })), removed: x.removed?.map((c) => ({ ...c, id: map(c.id) })) };

  const sets = s.sets.filter((x) => !dropped.has(x.id)).map(own);
  const trash = s.trash.map((t) => ({ ...t, set: own(t.set), starred: t.starred?.map(map) }));
  const key = (id: string) => ids.get(id) ?? id;
  const rekey = <T,>(rec: Record<string, T>) => Object.fromEntries(Object.entries(rec).filter(([k]) => !dropped.has(k)).map(([k, v]) => [key(k), v]));
  return {
    sets,
    trash,
    progress: rekey(s.progress),
    starred: Object.fromEntries(Object.entries(rekey(s.starred)).map(([k, v]) => [k, v.map(key)])),
    studies: rekey(s.studies),
    drafts: {},
    favorites: s.favorites.filter((id) => !dropped.has(id)).map(key),
    shortcuts: Object.fromEntries(Object.entries(s.shortcuts).map(([f, list]) => [f, list.filter((id) => !dropped.has(id)).map(key)])),
    tests: s.tests.filter((t) => !dropped.has(t.setId)).map((t) => ({ ...t, setId: key(t.setId) })),
    matches: s.matches.filter((m) => !dropped.has(m.setId)).map((m) => ({ ...m, setId: key(m.setId) })),
    synced: emptyMarks(),
  };
}

// ---------- rasmlar ----------
// Fayl nomi rasm mazmunidan olinadi: o'zgarmagan rasm bir xil yo'lga tushadi. Ombor: egasi/toplam/fayl
const JPEG = 'data:image/jpeg;base64,';
export const mediaPath = (x: Pick<StudySet, 'id' | 'ownerId'>, data?: string) => (data?.startsWith(JPEG) ? `${x.ownerId}/${x.id}/${hash(data)}.jpg` : null);

/** To'plamdagi omborga yuboriladigan rasmlar: yo'l -> rasm */
export function localMedia(x?: StudySet): Map<string, string> {
  const out = new Map<string, string>();
  if (!x) return out;
  for (const data of [x.cover, ...x.cards.map((c) => c.image)]) {
    const p = mediaPath(x, data);
    if (p) out.set(p, data!);
  }
  return out;
}
export const remotePaths = (r: RemoteSet) =>
  [r.cover_path, ...r.flashcards.filter((c) => c.status === 'active').map((c) => c.image_path)].filter((p): p is string => !!p);

/** save_study_set() ga yuboriladigan ko'rinish. Rasm bo'lmasa kalit qo'shilmaydi (eski izlar o'zgarmaydi). */
export function payload(x: StudySet, deleted = false) {
  return {
    id: x.id,
    title: x.title.slice(0, 200),
    description: x.description.slice(0, 2000),
    term_lang: x.termLang || 'en-US',
    def_lang: x.defLang || 'uz-UZ',
    level: x.level || null,
    category: x.category || null,
    tags: x.tags ?? [],
    visibility: x.isPublic ? 'public' : 'private',
    status: deleted ? 'deleted' : (x.status ?? 'published'),
    allow_copy: x.allowCopy ?? true,
    ...(mediaPath(x, x.cover) ? { cover_path: mediaPath(x, x.cover)! } : {}),
    cards: x.cards.map((c) => ({
      id: c.id,
      term: c.term.slice(0, 500),
      definition: c.def.slice(0, 500),
      example: c.example?.slice(0, 1000) || null,
      ...(mediaPath(x, c.image) ? { image_path: mediaPath(x, c.image)! } : {}),
    })),
  };
}
export const setMark = (x: StudySet, deleted = false) => hash(payload(x, deleted));

export interface RemoteSet {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  term_lang: string;
  def_lang: string;
  level: string | null;
  category: string | null;
  tags: string[];
  visibility: string;
  status: 'draft' | 'published' | 'archived' | 'deleted';
  allow_copy: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  cover_path?: string | null;
  flashcards: { id: string; term: string; definition: string; example: string | null; position: number; status: string; image_path?: string | null }[];
}

/** `media`: ombordan yuklab olingan rasmlar (yo'l -> rasm) */
export function fromRemote(r: RemoteSet, ownerName: string, local?: StudySet, media: Map<string, string> = new Map()): StudySet {
  const have = new Map([...localMedia(local), ...media]);
  const old = new Map(local?.cards.map((c) => [c.id, c.image]));
  // omborga yuborilmaydigan mahalliy rasm saqlanadi; yuborilganini boshqa qurilma o'chirgan bo'lsa, u ketadi
  const pick = (path: string | null | undefined, mine?: string) => (path && have.get(path)) || (local && mine && !mediaPath(local, mine) ? mine : undefined);
  const cards: Card[] = r.flashcards
    .filter((c) => c.status === 'active')
    .sort((a, b) => a.position - b.position)
    .map((c) => {
      const image = pick(c.image_path, old.get(c.id));
      return { id: c.id, term: c.term, def: c.definition, ...(c.example ? { example: c.example } : {}), ...(image ? { image } : {}) };
    });
  return {
    id: r.id,
    ownerId: r.owner_id,
    ownerName,
    title: r.title,
    description: r.description,
    isPublic: r.visibility === 'public',
    folderId: local?.folderId ?? null,
    termLang: r.term_lang,
    defLang: r.def_lang,
    level: r.level ?? undefined,
    category: r.category ?? undefined,
    tags: r.tags.length ? r.tags : undefined,
    status: r.status === 'draft' || r.status === 'archived' ? r.status : undefined,
    allowCopy: r.allow_copy,
    cover: pick(r.cover_path, local?.cover),
    removed: local?.removed,
    cards,
    createdAt: Date.parse(r.created_at),
    updatedAt: Date.parse(r.updated_at),
    lastOpened: local?.lastOpened ?? 0,
    lastTest: local?.lastTest ?? null,
  };
}

export const ownSets = (s: AppState) => s.sets.filter((x) => !x.external && x.ownerId === s.profile.id);

export interface SetPlan {
  save: { set: StudySet; deleted: boolean; mark: string }[];
  purge: string[];
}

export function planSets(s: AppState): SetPlan {
  const save: SetPlan['save'] = [];
  const consider = (set: StudySet, deleted: boolean) => {
    const mark = setMark(set, deleted);
    if (s.synced.sets[set.id] !== mark) save.push({ set, deleted, mark });
  };
  ownSets(s).forEach((x) => consider(x, false));
  const trashed = s.trash.filter((t) => !t.set.external && t.set.ownerId === s.profile.id);
  trashed.forEach((t) => consider(t.set, true));
  const here = new Set([...ownSets(s).map((x) => x.id), ...trashed.map((t) => t.set.id)]);
  return { save, purge: Object.keys(s.synced.sets).filter((id) => !here.has(id)) };
}

/** Bazadagi to'plamlarni mahalliy holatga qo'shadi */
/** `skip`: rasmi hozircha yuklab bo'lmagan to'plamlar — o'zgartirilmaydi va o'chirilgan deb ham hisoblanmaydi */
export function mergeSets(s: AppState, remote: RemoteSet[], newId: () => string, now = Date.now(), media: Map<string, string> = new Map(), skip: Set<string> = new Set()): Partial<AppState> {
  let sets = [...s.sets];
  let trash = [...s.trash];
  const marks = { ...s.synced.sets };
  const seen = new Set<string>();

  for (const r of remote) {
    seen.add(r.id);
    if (skip.has(r.id)) continue;
    const live = sets.find((x) => x.id === r.id);
    const binned = trash.find((t) => t.set.id === r.id);
    const local = live ?? binned?.set;
    const deleted = r.status === 'deleted';
    const incoming = fromRemote(r, s.profile.name, local, media);
    const remoteMark = setMark(incoming, deleted);
    // bu qurilmada butunlay o'chirilgan: qaytarmaymiz, keyingi yuborishda bazadan ham o'chadi
    if (!local && marks[r.id]) continue;
    if (local) {
      const localMark = setMark(local, !!binned);
      if (remoteMark === localMark) {
        marks[r.id] = remoteMark;
        continue;
      }
      const remoteChanged = marks[r.id] !== remoteMark;
      const localChanged = marks[r.id] !== localMark;
      if (!remoteChanged) continue;
      if (localChanged && marks[r.id]) {
        // ikkala tomonda o'zgargan: hech narsa yo'qolmasin, bazadagisi nusxa bo'lib qo'shiladi
        sets.push({ ...incoming, id: newId(), title: `${incoming.title} (conflict)`.slice(0, 200), cards: incoming.cards.map((c) => ({ ...c, id: newId() })), updatedAt: now });
        marks[r.id] = remoteMark;
        continue;
      }
    }
    sets = sets.filter((x) => x.id !== r.id);
    trash = trash.filter((t) => t.set.id !== r.id);
    if (deleted) trash.push({ set: incoming, deletedAt: r.deleted_at ? Date.parse(r.deleted_at) : now });
    else sets.push(incoming);
    marks[r.id] = remoteMark;
  }

  // boshqa qurilmada butunlay o'chirilganlar
  for (const id of Object.keys(marks)) {
    if (seen.has(id)) continue;
    const live = sets.find((x) => x.id === id);
    if (live && setMark(live) !== marks[id]) {
      delete marks[id]; // bu yerda o'zgartirilgan: qayta yuboriladi
      continue;
    }
    sets = sets.filter((x) => x.id !== id);
    trash = trash.filter((t) => t.set.id !== id);
    delete marks[id];
  }
  return { sets, trash, synced: { ...s.synced, sets: marks } };
}

// ---------- natija va shaxsiy belgilar ----------
export interface ProgressRow {
  card_id: string;
  box: number;
  next_review: string;
  right_count: number;
  wrong_count: number;
  streak: number;
  starred: boolean;
}

export function progressRows(s: AppState, cardIds: Set<string>): ProgressRow[] {
  const starred = new Set(Object.values(s.starred).flat());
  return [...cardIds]
    .filter((id) => s.progress[id] || starred.has(id) || s.synced.cards[id])
    .map((id) => {
      const p: Progress = s.progress[id] ?? { box: 0, next: 0, right: 0, wrong: 0 };
      return { card_id: id, box: p.box, next_review: new Date(p.next).toISOString(), right_count: p.right, wrong_count: p.wrong, streak: p.streak ?? 0, starred: starred.has(id) };
    });
}
export const rowMark = (r: ProgressRow) => hash([r.box, Date.parse(r.next_review), r.right_count, r.wrong_count, r.streak, r.starred]);

export function mergeProgress(s: AppState, rows: ProgressRow[]): Partial<AppState> {
  const progress = { ...s.progress };
  const starred = { ...s.starred };
  const cards = { ...s.synced.cards };
  const local = new Map(progressRows(s, new Set(rows.map((r) => r.card_id))).map((r) => [r.card_id, rowMark(r)]));
  for (const r of rows) {
    const mine = local.get(r.card_id);
    // mahalliy o'zgarish hali yuborilmagan bo'lsa, u ustun
    if (mine && cards[r.card_id] && mine !== cards[r.card_id]) continue;
    if (mine && !cards[r.card_id] && (s.progress[r.card_id]?.next ?? 0) > Date.parse(r.next_review)) continue;
    if (r.right_count + r.wrong_count > 0 || r.box > 0 || r.streak > 0) {
      progress[r.card_id] = { box: r.box, next: Date.parse(r.next_review), right: r.right_count, wrong: r.wrong_count, streak: r.streak };
    }
    const set = s.sets.find((x) => x.cards.some((c) => c.id === r.card_id));
    if (set) {
      const list = (starred[set.id] ?? []).filter((id) => id !== r.card_id);
      starred[set.id] = r.starred ? [...list, r.card_id] : list;
    }
    cards[r.card_id] = rowMark(r);
  }
  return { progress, starred, synced: { ...s.synced, cards } };
}

export interface UserSetRow {
  set_id: string;
  folder_id: string | null;
  favorite: boolean;
  study_count: number;
  last_opened_at: string | null;
}
export function userSetRows(s: AppState, setIds: Set<string>): UserSetRow[] {
  const folders = new Set(s.folders.map((f) => f.id));
  return s.sets
    .filter((x) => setIds.has(x.id))
    .map((x) => ({
      set_id: x.id,
      folder_id: x.folderId && folders.has(x.folderId) ? x.folderId : null,
      favorite: s.favorites.includes(x.id),
      study_count: s.studies[x.id] ?? 0,
      last_opened_at: x.lastOpened ? new Date(x.lastOpened).toISOString() : null,
    }));
}
export const userSetMark = (r: UserSetRow) => hash([r.folder_id, r.favorite, r.study_count, r.last_opened_at ? Date.parse(r.last_opened_at) : 0]);

export function mergeUserSets(s: AppState, rows: UserSetRow[]): Partial<AppState> {
  const marks = { ...s.synced.marks };
  const local = new Map(userSetRows(s, new Set(rows.map((r) => r.set_id))).map((r) => [r.set_id, userSetMark(r)]));
  let sets = s.sets;
  let favorites = s.favorites;
  const studies = { ...s.studies };
  for (const r of rows) {
    const mine = local.get(r.set_id);
    if (!mine || (marks[r.set_id] && mine !== marks[r.set_id])) continue;
    sets = sets.map((x) => (x.id === r.set_id ? { ...x, folderId: r.folder_id, lastOpened: Math.max(x.lastOpened, r.last_opened_at ? Date.parse(r.last_opened_at) : 0) } : x));
    favorites = favorites.filter((id) => id !== r.set_id);
    if (r.favorite) favorites = [r.set_id, ...favorites];
    studies[r.set_id] = Math.max(studies[r.set_id] ?? 0, r.study_count);
    marks[r.set_id] = userSetMark(r);
  }
  return { sets, favorites, studies, synced: { ...s.synced, marks } };
}

export function mergeFolders(s: AppState, remote: Folder[]): Partial<AppState> {
  const marks = { ...s.synced.folders };
  const ids = new Set(remote.map((f) => f.id));
  let folders = [...s.folders];
  for (const r of remote) {
    const local = folders.find((f) => f.id === r.id);
    if (!local && marks[r.id]) continue; // shu yerda o'chirilgan
    if (!local) folders.push({ id: r.id, name: r.name });
    else if (hash(local.name) === marks[r.id]) folders = folders.map((f) => (f.id === r.id ? { ...f, name: r.name } : f));
    marks[r.id] = hash(r.name);
  }
  for (const id of Object.keys(marks)) {
    if (ids.has(id)) continue;
    folders = folders.filter((f) => f.id !== id);
    delete marks[id];
  }
  return { folders, synced: { ...s.synced, folders: marks } };
}

// ---------- test va Match tarixi ----------
export interface AttemptRow {
  id: string;
  set_id: string | null;
  mode: string;
  score: number;
  max_score: number;
  correct: number;
  wrong: number;
  duration_ms: number;
  pairs: number | null;
  status: string;
  completed_at: string;
}

/** Bazadagi natijalarni qo'shadi (takrorlanmaydi); to'plamda so'nggi test foizi bo'lmasa, tiklaydi */
export function mergeAttempts(s: AppState, rows: AttemptRow[]): Partial<AppState> {
  const have = new Set([...s.tests.map((t) => t.id), ...s.matches.map((m) => m.id)]);
  const fresh = rows.filter((r) => r.set_id && r.status !== 'rejected' && !have.has(r.id));
  const added = fresh
    .filter((r) => r.mode === 'test')
    .map((r) => ({ id: r.id, setId: r.set_id!, score: r.score, total: r.max_score, at: Date.parse(r.completed_at), right: r.correct, wrong: r.wrong, ms: r.duration_ms }));
  const tests = [...s.tests, ...added].sort((a, b) => b.at - a.at).slice(0, 200);
  const matches = [
    ...s.matches,
    ...fresh.filter((r) => r.mode === 'match').map((r) => ({ id: r.id, setId: r.set_id!, ms: r.duration_ms, at: Date.parse(r.completed_at), name: s.profile.name, pairs: r.pairs ?? 6 })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 300);
  const sets = s.sets.map((x) => {
    if (x.lastTest != null) return x;
    const last = tests.find((t) => t.setId === x.id);
    return last && last.total > 0 ? { ...x, lastTest: Math.round((last.score / last.total) * 100) } : x;
  });
  const attempts = [...new Set([...s.synced.attempts, ...rows.map((r) => r.id)])].slice(-600);
  return { tests, matches, sets, synced: { ...s.synced, attempts } };
}

/** Server bir so'rovda ko'pi bilan 1000 qator beradi: qolganini ham sahifalab oladi */
export async function allRows<T = any>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>, size = 1000): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await page(out.length, out.length + size - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < size) return out;
  }
}

/** Serverga hali yuborilmagan narsa bormi. Yo'q bo'lsa, chiqishda sinxronlashni kutish shart emas. */
export function hasUnsynced(s: AppState): boolean {
  const plan = planSets(s);
  if (plan.save.length || plan.purge.length) return true;
  const synced = s.sets.filter((x) => s.synced.sets[x.id]);
  const setIds = new Set(synced.map((x) => x.id));
  const cardIds = new Set(synced.flatMap((x) => x.cards.map((k) => k.id)));
  if (progressRows(s, cardIds).some((r) => s.synced.cards[r.card_id] !== rowMark(r))) return true;
  if (userSetRows(s, setIds).some((r) => s.synced.marks[r.set_id] !== userSetMark(r))) return true;
  const folders = s.folders.filter((f) => isUuid(f.id));
  if (folders.some((f) => s.synced.folders[f.id] !== hash(f.name))) return true;
  if (Object.keys(s.synced.folders).some((id) => !s.folders.some((f) => f.id === id))) return true;
  if (folders.some((f) => (s.synced.shortcuts[f.id] ?? hash([])) !== hash((s.shortcuts[f.id] ?? []).filter((id) => setIds.has(id))))) return true;
  const done = new Set(s.synced.attempts);
  return [...s.tests, ...s.matches].some((a) => isUuid(a.id) && setIds.has(a.setId) && !done.has(a.id));
}
