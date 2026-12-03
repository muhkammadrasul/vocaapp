/* Optional Supabase sync. Enabled only when NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set.
   Local-first: the app works fully offline, every change is queued and pushed when signed in + online. */
import type { MatchScore, Op, StudySet } from '../types';
import { bumpFirst, COLORS, enqueue, getState, GUEST, hooks, resetLocal, shiftQueue, update } from './store';
import { communitySets } from './seed';

export const cloudEnabled: boolean = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: any = null;
async function sb(): Promise<any> {
  if (!cloudEnabled) throw new Error('Cloud sync is not configured');
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js');
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL as string, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    });
  }
  return client;
}

const iso = (ms: number) => new Date(ms).toISOString();

// ---------- auth ----------
let sessionBusy = false;
async function onSession(sess: any) {
  const u = sess?.user;
  if (!u || sessionBusy) return;
  const cur = getState().profile;
  if (cur.id === u.id) return;
  sessionBusy = true;
  try {
    const name: string = u.user_metadata?.name || u.user_metadata?.full_name || (u.email ? String(u.email).split('@')[0] : 'User');
    const color = COLORS[Math.abs([...String(u.id)].reduce((a, ch) => a + ch.charCodeAt(0), 0)) % COLORS.length];
    const oldId = cur.id;
    // adopt data created as a guest on this device
    update((s) => ({
      profile: { id: u.id, name, email: u.email ?? '', color, guest: false },
      sets: s.sets.map((x) => (x.ownerId === oldId ? { ...x, ownerId: u.id, ownerName: name } : x)),
    }));
    const c = await sb();
    await c.from('profiles').upsert({ id: u.id, display_name: name, color });
    getState().sets.filter((x) => x.ownerId === u.id).forEach((x) => enqueue({ t: 'upsertSet', id: x.id }));
    await pull();
    await flush();
  } finally {
    sessionBusy = false;
  }
}

export async function signUp(email: string, password: string, name: string) {
  const c = await sb();
  const { data, error } = await c.auth.signUp({ email, password, options: { data: { name } } });
  if (error) throw error;
  if (data.session) await onSession(data.session);
  return { needsConfirm: !data.session };
}
export async function signIn(email: string, password: string) {
  const c = await sb();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  await onSession(data.session);
}
export async function signInGoogle() {
  const c = await sb();
  const { error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
  if (error) throw error;
}
export async function signOut() {
  try {
    const c = await sb();
    await c.auth.signOut();
  } catch {
    /* offline sign-out still clears the device */
  }
  resetLocal();
}

export async function initCloud() {
  if (!cloudEnabled) return;
  hooks.flush = () => void flush();
  try {
    const c = await sb();
    const { data } = await c.auth.getSession();
    if (data.session) await onSession(data.session);
    c.auth.onAuthStateChange((ev: string, sess: any) => {
      if (ev === 'SIGNED_IN' && sess && getState().profile.guest) void onSession(sess);
    });
    window.addEventListener('online', () => void flush());
    void flush();
  } catch (e) {
    console.warn('cloud init failed', e);
  }
}

// ---------- pull ----------
const ms = (v: string | null | undefined) => (v ? new Date(v).getTime() : 0);

export async function pull() {
  const c = await sb();
  const me = getState().profile;
  if (me.guest) return;
  const [sets, folders, prog, tests, matches, streak] = await Promise.all([
    c.from('sets').select('*, cards(*), profiles(display_name)').eq('owner_id', me.id),
    c.from('folders').select('*').eq('user_id', me.id),
    c.from('card_progress').select('*').eq('user_id', me.id),
    c.from('test_results').select('*').eq('user_id', me.id).order('taken_at', { ascending: false }).limit(100),
    c.from('match_scores').select('*').eq('user_id', me.id).order('created_at', { ascending: false }).limit(100),
    c.from('streaks').select('*').eq('user_id', me.id).maybeSingle(),
  ]);
  if (sets.error) throw sets.error;

  const cloudSets: StudySet[] = (sets.data ?? []).map((r: any) => ({
    id: r.id,
    ownerId: r.owner_id,
    ownerName: r.profiles?.display_name ?? me.name,
    title: r.title,
    description: r.description ?? '',
    isPublic: !!r.is_public,
    folderId: r.folder_id ?? null,
    termLang: r.term_lang ?? 'en-US',
    cards: [...(r.cards ?? [])]
      .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))
      .map((k: any) => ({ id: k.id, term: k.term, def: k.definition, image: k.image_url ?? undefined })),
    createdAt: ms(r.created_at),
    updatedAt: ms(r.updated_at),
    lastOpened: 0,
    lastTest: null,
  }));

  update((s) => {
    const byId = new Map(s.sets.map((x) => [x.id, x]));
    const merged = [...s.sets];
    for (const cs of cloudSets) {
      const local = byId.get(cs.id);
      if (!local) merged.push(cs);
      else if (cs.updatedAt > local.updatedAt) {
        const i = merged.findIndex((x) => x.id === cs.id);
        merged[i] = { ...cs, lastOpened: local.lastOpened, lastTest: local.lastTest };
      }
    }
    const progress = { ...s.progress };
    for (const p of prog.data ?? []) {
      const loc = progress[p.card_id];
      const next = ms(p.next_review);
      if (!loc || next > loc.next) progress[p.card_id] = { box: p.box, next, right: p.correct_count, wrong: p.wrong_count };
    }
    const knownTests = new Set(s.tests.map((t) => t.id));
    const tests2 = [
      ...s.tests,
      ...(tests.data ?? [])
        .filter((t: any) => !knownTests.has(t.id))
        .map((t: any) => ({ id: t.id as string, setId: t.set_id as string, score: t.score as number, total: t.total as number, at: ms(t.taken_at) })),
    ].sort((a, b) => b.at - a.at);
    const folderIds = new Set(s.folders.map((f) => f.id));
    const folders2 = [...s.folders, ...(folders.data ?? []).filter((f: any) => !folderIds.has(f.id)).map((f: any) => ({ id: f.id, name: f.name }))];
    const mk = new Set(s.matches.map((m) => m.id));
    const matches2: MatchScore[] = [
      ...s.matches,
      ...(matches.data ?? []).filter((m: any) => !mk.has(m.id)).map((m: any) => ({ id: m.id, setId: m.set_id, ms: m.time_ms, at: ms(m.created_at), name: me.name })),
    ];
    const st = streak.data;
    const streak2 = st && st.last_study_date > s.streak.last ? { last: st.last_study_date as string, count: st.count as number } : s.streak;
    return { sets: merged, progress, folders: folders2, matches: matches2, tests: tests2, streak: streak2, lastSync: Date.now() };
  });

  // push anything that exists only locally
  const cloudIds = new Set(cloudSets.map((x) => x.id));
  getState().sets.filter((x) => x.ownerId === me.id && !cloudIds.has(x.id)).forEach((x) => enqueue({ t: 'upsertSet', id: x.id }));
}

// ---------- push (offline queue) ----------
let flushing = false;
export async function flush() {
  if (!cloudEnabled || flushing) return;
  const me = getState().profile;
  if (me.guest || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
  flushing = true;
  try {
    const c = await sb();
    while (getState().queue.length) {
      const op = getState().queue[0];
      try {
        await run(c, op, me.id);
        shiftQueue();
      } catch (e) {
        console.warn('sync failed', op, e);
        if ((op.tries ?? 0) >= 4) shiftQueue();
        else {
          bumpFirst();
          break;
        }
      }
    }
    update(() => ({ lastSync: Date.now() }));
  } catch (e) {
    console.warn('flush aborted', e);
  } finally {
    flushing = false;
  }
}

async function run(c: any, op: Op, uid: string) {
  const s = getState();
  const must = (r: any) => {
    if (r.error) throw r.error;
    return r;
  };
  switch (op.t) {
    case 'folder': {
      const f = s.folders.find((x) => x.id === op.id);
      if (f) must(await c.from('folders').upsert({ id: f.id, user_id: uid, name: f.name }));
      break;
    }
    case 'deleteFolder':
      must(await c.from('folders').delete().eq('id', op.id));
      break;
    case 'upsertSet': {
      const set = s.sets.find((x) => x.id === op.id);
      if (!set || set.ownerId !== uid) break; // saved copies of other people's sets stay local
      if (set.folderId) {
        const f = s.folders.find((x) => x.id === set.folderId);
        if (f) must(await c.from('folders').upsert({ id: f.id, user_id: uid, name: f.name }));
      }
      must(
        await c.from('sets').upsert({
          id: set.id,
          owner_id: uid,
          title: set.title,
          description: set.description,
          is_public: set.isPublic,
          folder_id: set.folderId,
          term_lang: set.termLang,
          created_at: iso(set.createdAt),
          updated_at: iso(set.updatedAt),
        })
      );
      if (set.cards.length) {
        must(
          await c.from('cards').upsert(
            set.cards.map((k, i) => ({ id: k.id, set_id: set.id, term: k.term, definition: k.def, image_url: k.image ?? null, position: i }))
          )
        );
        must(await c.from('cards').delete().eq('set_id', set.id).not('id', 'in', `(${set.cards.map((k) => k.id).join(',')})`));
      } else must(await c.from('cards').delete().eq('set_id', set.id));
      break;
    }
    case 'deleteSet':
      must(await c.from('sets').delete().eq('id', op.id));
      break;
    case 'progress': {
      const rows = op.ids
        .filter((id) => s.progress[id])
        .map((id) => {
          const p = s.progress[id];
          return { user_id: uid, card_id: id, box: p.box, next_review: iso(p.next), correct_count: p.right, wrong_count: p.wrong };
        });
      if (rows.length) must(await c.from('card_progress').upsert(rows, { onConflict: 'user_id,card_id' }));
      break;
    }
    case 'test': {
      const t = s.tests.find((x) => x.id === op.id);
      if (t) must(await c.from('test_results').upsert({ id: t.id, user_id: uid, set_id: t.setId, score: t.score, total: t.total, taken_at: iso(t.at) }));
      break;
    }
    case 'match': {
      const m = s.matches.find((x) => x.id === op.id);
      if (m) must(await c.from('match_scores').upsert({ id: m.id, user_id: uid, set_id: m.setId, time_ms: Math.round(m.ms), created_at: iso(m.at) }));
      break;
    }
    case 'streak':
      must(await c.from('streaks').upsert({ user_id: uid, last_study_date: s.streak.last, count: s.streak.count }));
      break;
  }
}

// ---------- public sets + leaderboard ----------
export async function searchPublic(q: string): Promise<StudySet[]> {
  const term = q.trim().toLowerCase();
  if (!cloudEnabled) return communitySets().filter((x) => !term || x.title.toLowerCase().includes(term) || x.ownerName.toLowerCase().includes(term));
  const c = await sb();
  let query = c.from('sets').select('*, cards(*), profiles(display_name)').eq('is_public', true).limit(30);
  if (term) query = query.ilike('title', `%${term.replace(/[%_]/g, '')}%`);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id,
    ownerId: r.owner_id,
    ownerName: r.profiles?.display_name ?? 'User',
    title: r.title,
    description: r.description ?? '',
    isPublic: true,
    folderId: null,
    termLang: r.term_lang ?? 'en-US',
    cards: [...(r.cards ?? [])]
      .sort((a: any, b: any) => (a.position ?? 0) - (b.position ?? 0))
      .map((k: any) => ({ id: k.id, term: k.term, def: k.definition, image: k.image_url ?? undefined })),
    createdAt: ms(r.created_at),
    updatedAt: ms(r.updated_at),
    lastOpened: 0,
    lastTest: null,
    external: true,
  }));
}

export interface LeaderRow {
  name: string;
  ms: number;
  pairs?: number;
}
export async function leaderboard(setId: string): Promise<{ rows: LeaderRow[]; global: boolean }> {
  const local = getState()
    .matches.filter((m) => m.setId === setId)
    .sort((a, b) => a.ms - b.ms)
    .slice(0, 10)
    .map((m) => ({ name: m.name, ms: m.ms, pairs: m.pairs ?? 6 }));
  if (!cloudEnabled || getState().profile.guest) return { rows: local, global: false };
  try {
    const c = await sb();
    const { data, error } = await c.from('match_scores').select('time_ms, profiles(display_name)').eq('set_id', setId).order('time_ms', { ascending: true }).limit(10);
    if (error) throw error;
    return { rows: (data ?? []).map((r: any) => ({ name: r.profiles?.display_name ?? 'User', ms: r.time_ms })), global: true };
  } catch {
    return { rows: local, global: false };
  }
}

export { GUEST };
