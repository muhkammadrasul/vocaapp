/** Admin panel so'rovlari. Ruxsatni baza tekshiradi (admin roli); bu yer faqat ko'rsatadi. */
import { cloudEnabled, sb, must } from './cloud';
import { getState } from './store';

export type AdminState = 'none' | 'ok';

export async function adminState(): Promise<AdminState> {
  if (!cloudEnabled || getState().profile.guest) return 'none';
  const c = await sb();
  const roles = must(await c.from('user_roles').select('role').eq('user_id', getState().profile.id).eq('role', 'admin').eq('status', 'active'));
  return roles.length ? 'ok' : 'none';
}

export interface AdminUser {
  id: string;
  username: string;
  full_name: string;
  created_at: string;
  suspended_at: string | null;
  deletion_requested_at: string | null;
}
export interface Report {
  id: string;
  type: string;
  details: string;
  created_at: string;
  set_id: string;
  study_sets: { title: string; visibility: string; blocked_at: string | null } | null;
}
export interface AdminData {
  counts: { users: number; sets: number; publicSets: number };
  users: AdminUser[];
  reports: Report[];
  /** null: bazada hali skript ishga tushirilmagan */
  feedback: Feedback[] | null;
  teachers: { user_id: string; name: string }[];
}

export async function loadAdmin(): Promise<AdminData> {
  const c = await sb();
  const count = async (q: any) => {
    const r = await q;
    if (r.error) throw r.error;
    return r.count ?? 0;
  };
  const head = (table: string) => c.from(table).select('id', { count: 'exact', head: true });
  const users: AdminUser[] = must(await c.from('profiles').select('id,username,full_name,created_at,suspended_at,deletion_requested_at').order('created_at', { ascending: false }).limit(200));
  const reports: Report[] = must(await c.from('moderation_reports').select('id,type,details,created_at,set_id,study_sets(title,visibility,blocked_at)').eq('status', 'open').order('created_at').limit(100));
  const pending: { user_id: string }[] = must(await c.from('user_roles').select('user_id').eq('role', 'teacher').eq('status', 'pending'));
  const fb = await c.rpc('admin_feedback');
  const names = new Map(users.map((u) => [u.id, u.full_name || u.username]));
  return {
    counts: { users: await count(head('profiles')), sets: await count(head('study_sets')), publicSets: await count(head('study_sets').eq('visibility', 'public')) },
    users,
    reports,
    feedback: fb.error ? null : fb.data,
    teachers: pending.map((p) => ({ user_id: p.user_id, name: names.get(p.user_id) ?? p.user_id })),
  };
}

/** Hech narsa o'zgarmasa ham xato: ruxsat qoidasi jim o'tkazib yubormasin */
const changed = (rows: unknown[]) => {
  if (!rows.length) throw new Error('not allowed');
};
export async function setSuspended(user: string, suspended: boolean) {
  const c = await sb();
  must(await c.rpc('admin_set_suspended', { p_user: user, p_suspended: suspended }));
}
export async function decideTeacher(user: string, approve: boolean) {
  const c = await sb();
  changed(must(await c.from('user_roles').update({ status: approve ? 'active' : 'rejected' }).eq('user_id', user).eq('role', 'teacher').select('user_id')));
}
export async function closeReport(id: string, status: 'resolved' | 'dismissed') {
  const c = await sb();
  changed(must(await c.from('moderation_reports').update({ status }).eq('id', id).select('id')));
}
export async function blockSet(id: string, blocked: boolean) {
  const c = await sb();
  changed(must(await c.from('study_sets').update({ blocked_at: blocked ? new Date().toISOString() : null }).eq('id', id).select('id')));
}

export const REPORT_TYPES = [
  ['inappropriate', 'Inappropriate content'],
  ['spam', 'Spam'],
  ['copyright', 'Copyright violation'],
  ['misleading', 'Incorrect or misleading'],
  ['harassment', 'Harassment or abuse'],
] as const;

export async function reportSet(setId: string, type: string) {
  const c = await sb();
  const r = await c.from('moderation_reports').insert({ reporter_id: getState().profile.id, set_id: setId, type });
  if (r.error && r.error.code !== '23505') throw r.error;
}

export interface Visitor {
  user_id: string;
  email: string;
  username: string;
  full_name: string;
  visits: number;
  first_visit: string | null;
  last_visit: string | null;
}
export async function loadVisitors(): Promise<Visitor[]> {
  const c = await sb();
  return must(await c.rpc('admin_visitors'));
}
export async function loadUserVisits(user: string): Promise<string[]> {
  const c = await sb();
  return (must(await c.rpc('admin_user_visits', { p_user: user })) as { visited_at: string }[]).map((x) => x.visited_at);
}

export interface Guest {
  device: string;
  kind: 'phone' | 'tablet' | 'computer';
  lang: string;
  visits: number;
  first_visit: string;
  last_visit: string;
  times: string[];
  /** mehmon rejimidan foydalangan; bazada skript ishga tushmagan bo'lsa yo'q */
  guest_mode?: boolean;
  /** shu qurilmadan keyin kirilgan hisob; kirilmagan bo'lsa bo'sh */
  name?: string | null;
  email?: string | null;
  registered_at?: string | null;
  linked_at?: string | null;
}
export async function loadGuests(): Promise<Guest[]> {
  const c = await sb();
  return must(await c.rpc('admin_guests'));
}

export interface Feedback {
  id: string;
  kind: 'suggestion' | 'complaint';
  message: string;
  created_at: string;
  name: string;
  email: string;
}
export async function sendFeedback(kind: Feedback['kind'], message: string) {
  const c = await sb();
  must(await c.rpc('send_feedback', { p_kind: kind, p_message: message }));
}
export async function closeFeedback(id: string) {
  const c = await sb();
  must(await c.rpc('admin_close_feedback', { p_id: id }));
}
