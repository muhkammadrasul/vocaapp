/**
 * Hisob va sinxronlash (Supabase). NEXT_PUBLIC_SUPABASE_URL va NEXT_PUBLIC_SUPABASE_ANON_KEY bo'lsa yoqiladi.
 * Mahalliy ma'lumot asosiy: dastur internetsiz ishlaydi, ulanish bo'lganda o'zgarishlar yuboriladi.
 */
import type { AppState, StudySet } from '../types';
import { COLORS, getState, hooks, resetLocal, subscribeStore, update } from './store';
import { communitySets } from './seed';
import {
  adopt, allRows, emptyMarks, hasUnsynced, fromRemote, hash, isUuid, mergeAttempts, mergeFolders, mergeProgress, mergeSets, mergeUserSets, localMedia, payload, planSets, remotePaths,
  progressRows, RemoteSet, rowMark, setMark, userSetMark, userSetRows,
} from './sync';
import { uid } from './study';

export const cloudEnabled: boolean = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: Promise<any> | null = null;
export function sb(): Promise<any> {
  if (!cloudEnabled) return Promise.reject(new Error('Cloud sync is not configured'));
  client ??= import('@supabase/supabase-js').then(
    ({ createClient }) =>
      createClient(process.env.NEXT_PUBLIC_SUPABASE_URL as string, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
      }),
    (e) => {
      client = null;
      throw e;
    }
  );
  return client;
}
export const must = (r: any) => {
  if (r.error) throw r.error;
  return r.data;
};

// ---------- hisob ----------
export interface Account {
  username: string;
  full_name: string;
  bio: string;
  avatar_path: string | null;
  language: string;
  profile_visibility: 'private' | 'public';
  leaderboard_opt_in: boolean;
  deletion_requested_at?: string | null;
}

/** Parol: kamida 8 belgi va bitta raqam */
export const passwordOk = (p: string) => p.length >= 8 && /\d/.test(p);

/** Server xabarlarini tushunarli matnga aylantiradi (tarjima kaliti) */
export function authMessage(e: unknown): string {
  const m = String((e as { message?: string })?.message ?? e).toLowerCase();
  if (/image (upload|download)/.test(m)) return 'Some pictures were not synced. Try again.';
  if (m.includes('session expired')) return 'Your sign-in has expired. Sign in again.';
  if (m.includes('too many attempts')) return 'Too many tries. Wait a minute and try again.';
  if (m.includes('sign in again')) return 'Sign out, sign in again, then delete within 10 minutes';
  if (m.includes('deletion requested')) return 'This account is scheduled for deletion';
  if (m.includes('invalid login')) return 'Wrong email or password';
  if (m.includes('not confirmed')) return 'Confirm your email first. Check your inbox.';
  if (m.includes('already registered')) return 'This email is already registered';
  if (m.includes('rate limit') || m.includes('security purposes')) return 'Too many tries. Wait a minute and try again.';
  if (m.includes('password')) return 'The password needs at least 8 characters and a number';
  if (m.includes('duplicate') || m.includes('23505')) return 'This username is taken';
  if (m.includes('token') || m.includes('otp')) return 'The code is wrong or has expired';
  if (m.includes('fetch') || m.includes('network')) return 'No internet connection';
  return 'Something went wrong. Try again.';
}

const here = (path: string) => location.origin + path;

export async function signUp(input: { email: string; password: string; username: string; fullName: string; teacher: boolean }) {
  const c = await sb();
  const data = must(
    await c.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: here('/auth/sign-in'),
        data: { username: input.username, full_name: input.fullName, language: getState().lang, ...(input.teacher ? { requested_role: 'teacher' } : {}) },
      },
    })
  );
  if (data.session) await onSession(data.session);
  return { needsConfirm: !data.session };
}
export async function signIn(email: string, password: string) {
  const c = await sb();
  const session = must(await c.auth.signInWithPassword({ email, password })).session;
  await onSession(session);
}

/** Supabase'da Google yoqilmagan bo'lsa, tugma ko'rsatilmaydi */
export async function googleEnabled(): Promise<boolean> {
  if (!cloudEnabled) return false;
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string } });
    return r.ok && !!(await r.json()).external?.google;
  } catch {
    return false;
  }
}
/** Google sahifasiga o'tadi; qaytganda sessiyani Supabase o'zi o'qiydi */
export async function signInGoogle() {
  const c = await sb();
  must(await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: here('/auth/sign-in'), queryParams: { prompt: 'select_account' } } }));
}
export async function sendReset(email: string) {
  const c = await sb();
  must(await c.auth.resetPasswordForEmail(email, { redirectTo: here('/auth/reset') }));
}
/** Xatdagi kod orqali tiklash */
export async function verifyResetCode(email: string, code: string) {
  const c = await sb();
  must(await c.auth.verifyOtp({ email, token: code.trim(), type: 'recovery' }));
}
export async function setPassword(password: string) {
  const c = await sb();
  must(await c.auth.updateUser({ password }));
}
export async function hasSession() {
  if (!cloudEnabled) return false;
  const c = await sb();
  return !!must(await c.auth.getSession()).session;
}

/** `work` tugasa true; `ms` ichida tugamasa false (ish orqada davom etadi) */
const within = (work: Promise<unknown>, ms: number) =>
  Promise.race([work.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), ms))]);

/** Chiqish. Yuborilmagan narsa bo'lmasa darrov chiqadi; bor bo'lsa qisqa muddat yuborishga uriniladi. */
export async function signOut(force = false, everywhere = false): Promise<boolean> {
  if (!force && hasUnsynced(getState())) {
    await within(sync(), 6000);
    if (getState().syncError || hasUnsynced(getState())) return false;
  }
  // bu qurilma endi shu hisobning push xabarlarini olmasin
  await within(import('./push').then((m) => m.dropPushOnSignOut()), 1500).catch(() => {});
  let done = false;
  try {
    const c = await sb();
    const out = c.auth.signOut({ scope: everywhere ? 'global' : 'local' }).then(({ error }: { error: unknown }) => {
      if (everywhere && error) throw error;
    });
    done = await within(out, everywhere ? 10_000 : 1500);
  } catch (e) {
    // boshqa qurilmalarni chiqarib bo'lmasa, buni yashirmaymiz; oddiy chiqish internetsiz ham ishlaydi
    if (everywhere) throw e;
  }
  // server javobini kutmaymiz: kirish kalitini shu qurilmadan o'zimiz o'chiramiz
  if (!done) Object.keys(localStorage).filter((k) => /^sb-.*-auth-token/.test(k)).forEach((k) => localStorage.removeItem(k));
  const unfinished = running;
  resetLocal();
  // orqada qolgan sinxronlash eski hisob ma'lumotini qaytarib yozib qo'ymasin
  void unfinished?.finally(() => getState().profile.guest && resetLocal());
  return true;
}

/** Parol bilan kiradimi (aks holda faqat Google) */
export async function usesPassword(): Promise<boolean> {
  const c = await sb();
  const u = must(await c.auth.getSession()).session?.user;
  return !!u?.app_metadata?.providers?.includes('email');
}
/**
 * Hisobni o'chirish so'rovi (30 kun ichida bekor qilsa bo'ladi). Avval kim ekani qayta tasdiqlanadi:
 * parol bilan, faqat Google bo'lsa oxirgi 10 daqiqada kirgan bo'lishi kerak.
 */
export async function requestDeletion(password: string, deletePublic: boolean) {
  const c = await sb();
  const u = must(await c.auth.getSession()).session?.user;
  if (!u) throw new Error('session expired');
  if (u.app_metadata?.providers?.includes('email')) must(await c.auth.signInWithPassword({ email: u.email, password }));
  else if (Date.now() - Date.parse(u.last_sign_in_at ?? '') > 600_000) throw new Error('sign in again');
  await sync();
  must(await c.rpc('request_account_deletion', { p_delete_public_sets: deletePublic }));
}
/** Faqat Google bilan kiradigan hisob oxirgi 10 daqiqada kirmagan bo'lsa, o'chirishdan oldin qayta tasdiqlashi kerak */
export async function needsRecentSignIn(): Promise<boolean> {
  const c = await sb();
  const u = must(await c.auth.getSession()).session?.user;
  if (!u || u.app_metadata?.providers?.includes('email')) return false;
  return !(Date.now() - Date.parse(u.last_sign_in_at ?? '') <= 600_000);
}
export async function cancelDeletion() {
  const c = await sb();
  must(await c.rpc('cancel_account_deletion'));
  void sync();
}

/** Joriy kirish parol bilanmi (Google orqali kirilgan bo'lsa false) */
export async function signedInWithPassword() {
  const c = await sb();
  const { data } = await c.auth.mfa.getAuthenticatorAssuranceLevel();
  return !!data?.currentAuthenticationMethods?.some((m: { method: string } | string) => (typeof m === 'string' ? m : m.method) === 'password');
}
export async function loadAccount(): Promise<Account> {
  const c = await sb();
  return must(
    await c.from('profiles').select('username,full_name,bio,avatar_path,language,profile_visibility,leaderboard_opt_in,deletion_requested_at').eq('id', getState().profile.id).single()
  );
}
export async function saveAccount(patch: Partial<Account>) {
  const c = await sb();
  must(await c.from('profiles').update(patch).eq('id', getState().profile.id));
  const p = getState().profile;
  update(() => ({ profile: { ...p, name: patch.full_name || patch.username || p.name } }));
}
export async function uploadAvatar(dataUrl: string): Promise<string> {
  const c = await sb();
  const blob = await (await fetch(dataUrl)).blob();
  const path = `${getState().profile.id}/avatar.jpg`;
  must(await c.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg' }));
  await saveAccount({ avatar_path: path });
  return path;
}
export const avatarUrl = (path: string | null) =>
  path && cloudEnabled ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${path}` : null;

let sessionBusy: Promise<void> | null = null;
function onSession(sess: any): Promise<void> {
  const u = sess?.user;
  if (!u) return Promise.resolve();
  if (getState().profile.id === u.id) return Promise.resolve();
  sessionBusy ??= (async () => {
    try {
      const name: string = u.user_metadata?.full_name || u.user_metadata?.username || String(u.email ?? 'User').split('@')[0];
      const color = COLORS[Math.abs([...String(u.id)].reduce((a, ch) => a + ch.charCodeAt(0), 0)) % COLORS.length];
      const s = getState();
      // boshqa hisobning ma'lumoti qolgan bo'lsa, aralashtirmaymiz
      if (!s.profile.guest && s.profile.id !== u.id) resetLocal();
      const guest = getState();
      update(() => ({ ...adopt(guest, u.id, name, uid), profile: { id: u.id, name, email: u.email ?? '', color, guest: false } }));
      await sync();
    } finally {
      sessionBusy = null;
    }
  })();
  return sessionBusy;
}

// ---------- sinxronlash ----------
let running: Promise<void> | null = null;
let again = false;

export function sync(): Promise<void> {
  if (!cloudEnabled || getState().profile.guest) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await runSync();
      } while (again);
      update(() => ({ syncError: '', lastSync: Date.now() }));
    } catch (e) {
      console.warn('sync failed', e);
      update(() => ({ syncError: authMessage(e) }));
    } finally {
      running = null;
    }
  })();
  return running;
}

const mark = (fn: (m: AppState['synced']) => Partial<AppState['synced']>) => update((s) => ({ synced: { ...s.synced, ...fn(s.synced) } }));

const MEDIA = 'set-media';
const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('read failed'));
    fr.onload = () => resolve(String(fr.result));
    fr.readAsDataURL(new Blob([blob], { type: 'image/jpeg' }));
  });

/** Qurilmada yo'q rasmlarni yuklab oladi. Yuklab bo'lmagan to'plamlar `skip` ga tushadi. */
export async function downloadMedia(c: any, remote: RemoteSet[]) {
  const media = new Map<string, string>();
  const skip = new Set<string>();
  const s = getState();
  for (const r of remote) {
    const local = s.sets.find((x) => x.id === r.id) ?? s.trash.find((t) => t.set.id === r.id)?.set;
    const have = localMedia(local);
    for (const path of remotePaths(r)) {
      if (have.has(path) || media.has(path)) continue;
      const res = await c.storage.from(MEDIA).download(path);
      if (res.error) {
        console.warn('image download failed', path, res.error);
        skip.add(r.id);
      } else media.set(path, await toDataUrl(res.data));
    }
  }
  return { media, skip };
}

async function uploadMedia(c: any, set: StudySet) {
  for (const [path, data] of localMedia(set)) {
    const blob = await (await fetch(data)).blob();
    const res = await c.storage.from(MEDIA).upload(path, blob, { contentType: 'image/jpeg' });
    if (res.error && !/exist|duplicate/i.test(res.error.message)) throw res.error;
  }
}

/** Butunlay o'chirilgan to'plamning fayllari ham o'chadi */
async function removeMedia(c: any, folder: string) {
  const list = must(await c.storage.from(MEDIA).list(folder, { limit: 1000 }));
  if (list.length) must(await c.storage.from(MEDIA).remove(list.map((f: { name: string }) => `${folder}/${f.name}`)));
}

async function runSync() {
  const c = await sb();
  const me = getState().profile.id;
  const { data: sess } = await c.auth.getSession();
  if (sess.session?.user.id !== me) throw new Error('session expired');

  // o'chirish so'ralgan hisobga baza yozishga ruxsat bermaydi
  const prof = must(await c.from('profiles').select('deletion_requested_at,avatar_path,updated_at').eq('id', me).single());
  // o'zi yuklagan rasm ustun, bo'lmasa Google'dagi rasm
  const meta = sess.session.user.user_metadata ?? {};
  const own = avatarUrl(prof.avatar_path);
  const photo: string | undefined = own ? `${own}?v=${Date.parse(prof.updated_at)}` : meta.avatar_url || meta.picture || undefined;
  if (getState().profile.photo !== photo) update((s) => ({ profile: { ...s.profile, photo } }));
  if (prof.deletion_requested_at) throw new Error('deletion requested');

  // 1. papkalar: olish, keyin yuborish
  const folders = await allRows<any>((a, b) => c.from('folders').select('id,name').order('id').range(a, b));
  update((s) => mergeFolders(s, folders));
  for (const f of getState().folders.filter((x) => isUuid(x.id))) {
    if (getState().synced.folders[f.id] === hash(f.name)) continue;
    must(await c.from('folders').upsert({ id: f.id, user_id: me, name: f.name.slice(0, 100) || '-' }));
    mark((m) => ({ folders: { ...m.folders, [f.id]: hash(f.name) } }));
  }
  for (const id of Object.keys(getState().synced.folders)) {
    if (getState().folders.some((f) => f.id === id)) continue;
    must(await c.from('folders').delete().eq('id', id));
    mark((m) => ({ folders: Object.fromEntries(Object.entries(m.folders).filter(([k]) => k !== id)) }));
  }

  // 2. to'plamlar
  const remote: RemoteSet[] = await allRows<RemoteSet>((a, b) => c.from('study_sets').select('*, flashcards(*)').eq('owner_id', me).order('id').range(a, b));
  const { media, skip } = await downloadMedia(c, remote);
  update((s) => mergeSets(s, remote, uid, Date.now(), media, skip));
  const plan = planSets(getState());
  const onServer = new Set(remote.map((r) => r.id));
  let mediaError: unknown = skip.size ? new Error('image download failed') : null;
  for (const { set, deleted, mark: m } of plan.save) {
    if (skip.has(set.id)) continue;
    const p = payload(set, deleted);
    // rasm bazadagi yozuvdan OLDIN omborda bo'lishi kerak. Yangi to'plam avval rasmsiz yaratiladi
    // (ombor faqat mavjud to'plam papkasiga yozishga ruxsat beradi).
    if (!deleted && localMedia(set).size) {
      try {
        if (!onServer.has(set.id)) {
          const bare = payload({ ...set, cover: undefined, cards: set.cards.map((k) => ({ ...k, image: undefined })) });
          must(await c.rpc('save_study_set', { p: bare }));
        }
        await uploadMedia(c, set);
      } catch (e) {
        // bitta rasm qolgan sinxronlashni to'xtatmasin; izi saqlanmaydi, keyin qayta uriniladi
        console.warn('image upload failed', set.id, e);
        mediaError = e;
        continue;
      }
    }
    // yangi to'plam o'chirilgan holatda yaratilmaydi: avval saqlanadi, keyin o'chiriladi
    must(await c.rpc('save_study_set', { p: { ...p, status: deleted ? 'published' : p.status } }));
    if (deleted) must(await c.from('study_sets').update({ status: 'deleted' }).eq('id', set.id));
    mark((x) => ({ sets: { ...x.sets, [set.id]: m } }));
  }
  for (const id of plan.purge) {
    await removeMedia(c, `${me}/${id}`);
    must(await c.from('study_sets').update({ status: 'deleted' }).eq('id', id));
    must(await c.from('study_sets').delete().eq('id', id));
    mark((x) => ({ sets: Object.fromEntries(Object.entries(x.sets).filter(([k]) => k !== id)) }));
  }

  // 3. kartalar bo'yicha natija (faqat bazada bor kartalar)
  const synced = getState().sets.filter((x) => getState().synced.sets[x.id]);
  const cardIds = new Set(synced.flatMap((x) => x.cards.map((k) => k.id)));
  const progress = await allRows<any>((a, b) => c.from('user_card_progress').select('card_id,box,next_review,right_count,wrong_count,streak,starred').order('card_id').range(a, b));
  update((s) => mergeProgress(s, progress.filter((r: { card_id: string }) => cardIds.has(r.card_id))));
  const rows = progressRows(getState(), cardIds).filter((r) => getState().synced.cards[r.card_id] !== rowMark(r));
  for (let i = 0; i < rows.length; i += 500) {
    const part = rows.slice(i, i + 500);
    must(await c.from('user_card_progress').upsert(part.map((r) => ({ ...r, user_id: me })), { onConflict: 'user_id,card_id' }));
    mark((m) => ({ cards: { ...m.cards, ...Object.fromEntries(part.map((r) => [r.card_id, rowMark(r)])) } }));
  }

  // 4. shaxsiy belgilar va yorliqlar
  const setIds = new Set(synced.map((x) => x.id));
  const userSets = await allRows<any>((a, b) => c.from('user_sets').select('set_id,folder_id,favorite,study_count,last_opened_at').order('set_id').range(a, b));
  update((s) => mergeUserSets(s, userSets.filter((r: { set_id: string }) => setIds.has(r.set_id))));
  const marks = userSetRows(getState(), setIds).filter((r) => getState().synced.marks[r.set_id] !== userSetMark(r));
  if (marks.length) {
    must(await c.from('user_sets').upsert(marks.map((r) => ({ ...r, user_id: me })), { onConflict: 'user_id,set_id' }));
    mark((m) => ({ marks: { ...m.marks, ...Object.fromEntries(marks.map((r) => [r.set_id, userSetMark(r)])) } }));
  }
  for (const f of getState().folders.filter((x) => getState().synced.folders[x.id])) {
    const list = (getState().shortcuts[f.id] ?? []).filter((id) => setIds.has(id));
    if ((getState().synced.shortcuts[f.id] ?? hash([])) === hash(list)) {
      if (!list.length) {
        const there = must(await c.from('folder_shortcuts').select('set_id').eq('folder_id', f.id));
        const add = there.map((r: { set_id: string }) => r.set_id).filter((id: string) => setIds.has(id));
        if (add.length) {
          update((s) => ({ shortcuts: { ...s.shortcuts, [f.id]: add } }));
          mark((m) => ({ shortcuts: { ...m.shortcuts, [f.id]: hash(add) } }));
        }
      }
      continue;
    }
    must(await c.from('folder_shortcuts').delete().eq('folder_id', f.id));
    if (list.length) must(await c.from('folder_shortcuts').insert(list.map((set_id) => ({ folder_id: f.id, set_id }))));
    mark((m) => ({ shortcuts: { ...m.shortcuts, [f.id]: hash(list) } }));
  }

  // 5. test va Match natijalari (server tekshiradi; takror yuborish xavfsiz)
  const history = must(
    await c.from('study_attempts').select('id,set_id,mode,score,max_score,correct,wrong,duration_ms,pairs,status,completed_at')
      .eq('user_id', me).in('mode', ['test', 'match']).order('completed_at', { ascending: false }).limit(300)
  );
  update((s) => mergeAttempts(s, history));
  const st = getState();
  const done = new Set(st.synced.attempts);
  const pending = [
    ...st.tests.map((t) => ({ id: t.id, set: t.setId, mode: 'test', score: t.score, max: t.total, right: t.right ?? 0, wrong: t.wrong ?? 0, ms: t.ms ?? 0, pairs: null as number | null, at: t.at })),
    ...st.matches.map((m) => ({ id: m.id, set: m.setId, mode: 'match', score: m.pairs ?? 6, max: m.pairs ?? 6, right: m.pairs ?? 6, wrong: 0, ms: Math.round(m.ms), pairs: m.pairs ?? 6, at: m.at })),
  ].filter((a) => !done.has(a.id) && isUuid(a.id) && setIds.has(a.set));
  for (const a of pending.slice(0, 25)) {
    const r = await c.rpc('submit_attempt', {
      p_id: a.id, p_set: a.set, p_mode: a.mode, p_score: a.score, p_max_score: a.max, p_correct: a.right, p_wrong: a.wrong,
      p_duration_ms: a.ms, p_pairs: a.pairs, p_completed_at: new Date(a.at).toISOString(),
    });
    // juda eski yoki noto'g'ri natija qayta yuborilmaydi
    if (r.error && r.error.code !== '22023') {
      if (r.error.code === '54000') break;
      throw r.error;
    }
    mark((m) => ({ attempts: [...m.attempts, a.id].slice(-600) }));
  }
  if (mediaError) throw new Error('image upload failed');
}

/** Bazada hali yo'q o'zgarishlar bormi */
export const pendingSets = (s: AppState) => {
  const p = planSets(s);
  return p.save.length + p.purge.length;
};

/** Admin statistikasi uchun; xato bo'lsa dasturga xalaqit bermaydi */
async function recordVisit() {
  if (getState().profile.guest) return;
  try {
    await (await sb()).rpc('record_visit');
  } catch {
    /* internet yo'q */
  }
}

/** Ro'yxatdan o'tmagan tashrif: qurilmaning tasodifiy kodi, turi va tili (shaxs aniqlanmaydi) */
async function recordGuestVisit() {
  try {
    const c = await sb();
    if ((await c.auth.getSession()).data.session || !navigator.onLine) return;
    let device = localStorage.getItem('vocaapp-device');
    if (!device) localStorage.setItem('vocaapp-device', (device = uid()));
    if (!isUuid(device)) return;
    const wide = Math.min(screen.width, screen.height);
    const kind = !matchMedia('(pointer: coarse)').matches ? 'computer' : wide >= 600 ? 'tablet' : 'phone';
    const args = { p_device: device, p_kind: kind, p_lang: getState().lang };
    // mehmon rejimi alohida belgilanadi; bazada hali bu funksiya bo'lmasa, oddiy tashrif yoziladi
    if (getState().guestMode && !(await c.rpc('record_guest_mode', args)).error) return;
    await c.rpc('record_guest_visit', args);
  } catch {
    /* statistika dasturga xalaqit bermaydi */
  }
}

/** Shu qurilmada avval hisobsiz foydalanilgan bo'lsa, o'sha tashriflar hisobga biriktiriladi */
async function linkGuest() {
  if (getState().profile.guest) return;
  try {
    const device = localStorage.getItem('vocaapp-device');
    if (!device || !isUuid(device)) return;
    // biriktirilgach kod o'chiriladi: shu qurilmada keyin mehmon bo'lgan boshqa odam aralashib ketmasin
    if (!(await (await sb()).rpc('link_guest_device', { p_device: device })).error) localStorage.removeItem('vocaapp-device');
  } catch {
    /* internet yo'q: keyingi safar */
  }
}

export function enterGuestMode() {
  update(() => ({ guestMode: true }));
  void recordGuestVisit();
}

export async function initCloud() {
  if (!cloudEnabled) return;
  if (getState().profile.guest) void recordGuestVisit();
  let timer: ReturnType<typeof setTimeout> | undefined;
  // har qanday o'zgarishdan 3 soniya keyin yuboriladi
  let last = getState();
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void sync(), 3000);
  };
  subscribeStore(() => {
    const s = getState();
    const changed = s.sets !== last.sets || s.trash !== last.trash || s.folders !== last.folders || s.progress !== last.progress ||
      s.starred !== last.starred || s.favorites !== last.favorites || s.shortcuts !== last.shortcuts || s.tests !== last.tests || s.matches !== last.matches;
    last = s;
    if (changed && !running && !s.profile.guest) later();
  });
  hooks.flush = () => later();
  try {
    const c = await sb();
    c.auth.onAuthStateChange((ev: string, sess: any) => {
      // Supabase hodisasi ichida to'g'ridan-to'g'ri so'rov yuborib bo'lmaydi
      if (sess && (ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION')) setTimeout(() => void onSession(sess).then(() => sync()).then(recordVisit).then(linkGuest), 0);
    });
    window.addEventListener('online', () => void sync());
    // ilovaga qaytilganda ham tashrif yoziladi (server 30 daqiqada bittadan ortiq yozmaydi)
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void recordVisit());
  } catch (e) {
    console.warn('cloud init failed', e);
  }
}

// ---------- ommaviy to'plamlar ----------
export interface Creator {
  id: string;
  username: string;
  avatar_path: string | null;
  photo?: string | null;
}
/** O'zi yuklagan rasm ustun, bo'lmasa Google'dagisi */
export const creatorPhoto = (c?: Creator | null) => (c ? (avatarUrl(c.avatar_path) ?? c.photo ?? undefined) : undefined);
/** `ownerId`: faqat shu muallifning ommaviy to'plamlari ("hamma to'plamlarim" havolasi) */
/** `by`: faqat shu muallifning ommaviy to'plamlari ("hamma to'plamlarim" havolasi) */
export async function searchPublic(q: string, ownerId?: string): Promise<StudySet[]> {
  const term = q.trim().toLowerCase();
  if (!cloudEnabled) return communitySets().filter((x) => !term || x.title.toLowerCase().includes(term) || x.ownerName.toLowerCase().includes(term));
  const c = await sb();
  let query = c.from('study_sets').select('*, flashcards(*)').eq('visibility', 'public').eq('status', 'published').order('published_at', { ascending: false }).order('title').limit(ownerId ? 100 : 30);
  if (ownerId) query = query.eq('owner_id', ownerId);
  if (term) query = query.ilike('title', `%${term.replace(/[%_]/g, '')}%`);
  const data: RemoteSet[] = must(await query);
  const owners = [...new Set(data.map((r) => r.owner_id).filter(Boolean))];
  const creators = owners.length ? must(await c.from('creators').select('*').in('id', owners)) : [];
  const by = new Map<string, Creator>(creators.map((x: Creator) => [x.id, x]));
  return data
    .filter((r) => r.owner_id !== getState().profile.id)
    .map((r) => ({ ...fromRemote(r, '@' + (by.get(r.owner_id)?.username ?? 'user')), ownerPhoto: creatorPhoto(by.get(r.owner_id)), external: true, isPublic: true }));
}

export interface LeaderRow {
  name: string;
  ms: number;
  pairs?: number;
}
/** Umumiy reyting keyingi versiyada; hozir shu qurilmadagi natijalar */
export async function leaderboard(setId: string): Promise<{ rows: LeaderRow[]; global: boolean }> {
  const rows = getState()
    .matches.filter((m) => m.setId === setId)
    .sort((a, b) => a.ms - b.ms)
    .slice(0, 10)
    .map((m) => ({ name: m.name, ms: m.ms, pairs: m.pairs ?? 6 }));
  return { rows, global: false };
}

export { emptyMarks, setMark };
