/** Guruhlar, sinflar va bildirishnomalar. Ruxsatni baza funksiyalari tekshiradi. */
import { useSyncExternalStore } from 'react';
import { cloudEnabled, must, sb, sync } from './cloud';
import { getState } from './store';

export type Kind = 'group' | 'class';
export interface Group {
  id: string;
  kind: Kind;
  name: string;
  /** sinf kodi faqat o'qituvchiga keladi */
  code: string | null;
  is_owner: boolean;
  members: number;
  sets: number;
}
export interface Person {
  user_id: string | null;
  username: string;
  full_name: string | null;
  is_owner: boolean;
}
export interface GroupSet {
  set_id: string;
  title: string;
  owner_username: string | null;
  cards: number;
  can_remove: boolean;
}
export interface Note {
  id: number;
  type: 'share' | 'member' | 'set' | 'announcement';
  created_at: string;
  unread: boolean;
  actor: string | null;
  group_id: string | null;
  group_name: string | null;
  set_id: string | null;
  set_title: string | null;
  message: string | null;
}

const call = async <T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T> => must(await (await sb()).rpc(fn, args)) as T;

export const myGroups = () => call<Group[]>('my_groups');
export const createGroup = (name: string, kind: Kind) => call<string>('create_group', { p_name: name.slice(0, 80), p_kind: kind });
/** null: bunday kod yo'q */
export const joinGroup = (code: string) => call<string | null>('join_group', { p_code: code });
export const leaveGroup = (group: string, user?: string) => call('leave_group', { p_group: group, p_user: user ?? null });
export const deleteGroup = (group: string) => call('delete_group', { p_group: group });
export const groupPeople = (group: string) => call<Person[]>('group_people', { p_group: group });
export const groupContent = (group: string) => call<GroupSet[]>('group_content', { p_group: group });
export async function addGroupSet(group: string, set: string) {
  await sync(); // to'plam avval bazada bo'lishi kerak
  await call('add_group_set', { p_group: group, p_set: set });
}
export const removeGroupSet = (group: string, set: string) => call('remove_group_set', { p_group: group, p_set: set });
export const announce = (message: string) => call<number>('admin_announce', { p_message: message });

export type Teacher = 'yes' | 'pending' | 'no';
export async function teacherState(): Promise<Teacher> {
  const c = await sb();
  const roles: { role: string; status: string }[] = must(await c.from('user_roles').select('role,status').eq('user_id', getState().profile.id));
  if (roles.some((r) => r.status === 'active' && (r.role === 'teacher' || r.role === 'admin'))) return 'yes';
  return roles.some((r) => r.role === 'teacher' && r.status === 'pending') ? 'pending' : 'no';
}
export const applyTeacher = () => call('apply_teacher');

// ---------- bildirishnomalar ----------
export const myNotes = () => call<Note[]>('my_notifications');

let unread = 0;
let checked = 0;
const subs = new Set<() => void>();
const setUnread = (n: number) => {
  unread = n;
  subs.forEach((f) => f());
};
/** O'qilmaganlar soni; ko'pi bilan yarim daqiqada bir so'raladi. Xato (internet, skript yo'q) jim o'tadi. */
export async function refreshUnread(force = false) {
  if (!cloudEnabled || getState().profile.guest) return setUnread(0);
  if (!force && Date.now() - checked < 30_000) return;
  checked = Date.now();
  try {
    setUnread(await call<number>('unread_count'));
  } catch {
    /* keyingi safar */
  }
}
export async function markNotesRead() {
  await call('mark_notifications_read');
  setUnread(0);
}
export const useUnread = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => unread,
    () => 0
  );

/** Taklif havolasidagi kod: kirmagan odam ro'yxatdan o'tgach ham yo'qolmasin */
export const JOIN_KEY = 'vocaapp-join';
export const inviteLink = (code: string) => `${location.origin}/groups?join=${encodeURIComponent(code)}`;
