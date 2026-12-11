/** Ulashish: ruxsatni baza tekshiradi (RLS va share_set funksiyalari) */
import { cloudEnabled, creatorPhoto, downloadMedia, must, sb, sync } from './cloud';
import { getState } from './store';
import { fromRemote, RemoteSet } from './sync';
import { putPreview } from './preview';

const shared = async (c: any): Promise<{ set_id: string; owner_username: string; can_copy: boolean }[]> =>
  getState().profile.guest ? [] : must(await c.rpc('shared_with_me'));

/** Qurilmada yo'q to'plamni (ommaviy yoki menga ulashilgan) ochadi; ruxsat bo'lmasa false */
export async function openRemoteSet(id: string): Promise<boolean> {
  if (!cloudEnabled) return false;
  const c = await sb();
  const r: RemoteSet | null = must(await c.from('study_sets').select('*, flashcards(*)').eq('id', id).maybeSingle());
  if (!r || r.status !== 'published') return false;
  const mine = (await shared(c)).find((x) => x.set_id === id);
  const isPublic = r.visibility === 'public';
  const creator = mine ? null : must(await c.from('creators').select('*').eq('id', r.owner_id).maybeSingle());
  const { media } = await downloadMedia(c, [r]);
  // guruh yoki sinf to'plami: muallif nomi alohida so'raladi
  const viaGroup = mine || creator || getState().profile.guest ? null : (await c.rpc('group_set_owner', { p_set: id })).data;
  const set = fromRemote(r, '@' + (mine?.owner_username ?? creator?.username ?? viaGroup ?? 'user'), undefined, media);
  putPreview({ ...set, ownerPhoto: creatorPhoto(creator), external: true, isPublic, allowCopy: mine?.can_copy || (isPublic && r.allow_copy) });
  return true;
}

export async function sharedWithMe(): Promise<{ id: string; title: string; owner: string }[]> {
  const c = await sb();
  const list = await shared(c);
  if (!list.length) return [];
  const sets: { id: string; title: string }[] = must(await c.from('study_sets').select('id,title').in('id', list.map((x) => x.set_id)));
  return list.flatMap((x) => {
    const s = sets.find((y) => y.id === x.set_id);
    return s ? [{ id: s.id, title: s.title, owner: x.owner_username }] : [];
  });
}

export interface Share {
  user_id: string;
  username: string;
  can_copy: boolean;
}
export async function listShares(setId: string): Promise<Share[]> {
  await sync(); // to'plam avval bazada bo'lishi kerak
  const c = await sb();
  return must(await c.rpc('set_shares', { p_set: setId }));
}
/** false: bunday foydalanuvchi topilmadi (yoki o'zingiz) */
export async function shareWith(setId: string, username: string, canCopy: boolean): Promise<boolean> {
  const c = await sb();
  must(await c.rpc('share_set', { p_set: setId, p_username: username, p_can_copy: canCopy }));
  const name = username.trim().replace(/^@/, '').toLowerCase();
  return (await listShares(setId)).some((x) => x.username === name);
}
export async function unshare(setId: string, userId: string) {
  const c = await sb();
  must(await c.from('study_set_shares').delete().eq('set_id', setId).eq('user_id', userId));
}

export const setUrl = (setId: string) => `${location.origin}/set?id=${encodeURIComponent(setId)}`;
/** Muallifning hamma ommaviy to'plamlari bitta sahifada (/search?set=<muallif>) */
export const ownerUrl = (ownerId: string) => `${location.origin}/search?set=${encodeURIComponent(ownerId)}`;

export const copyLink = (setId: string, title: string) => sendLink(setUrl(setId), title);

export async function sendLink(url: string, title: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (navigator.share) {
      await navigator.share({ title, url });
      return 'shared';
    }
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
