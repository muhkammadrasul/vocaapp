import { nav, useRoute } from '../lib/router';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { useUnread } from '../lib/groups';
import type { IconName } from './ui';

export interface MenuItem {
  key: string;
  label: string;
  icon: IconName;
  go: () => void;
  on: boolean;
  /** o'qilmagan xabarlar soni */
  badge?: number;
}

/** Chapdan ochiladigan menyu bandlari (planshet va kompyuter). */
export function useMenu() {
  const t = useT();
  const unread = useUnread();
  const r = useRoute();
  const folders = useStore((s) => s.folders);
  const pins = useStore((s) => s.pinned);
  const tab: string = r.name === 'library' ? (r.extra?.tab ?? 'sets') : '';
  const openFolder: string | undefined = r.name === 'library' ? r.extra?.open : undefined;
  const page = (name: string, label: string, icon: IconName): MenuItem => ({ key: name, label, icon, go: () => nav(name), on: r.name === name });
  const lib = (key: string, label: string, icon: IconName): MenuItem => ({ key, label, icon, go: () => nav('library', undefined, { tab: key }), on: tab === key && !openFolder });

  const main: MenuItem[] = [
    page('home', t('Home'), 'home'),
    page('groups', t('Study groups'), 'people'),
    page('games', t('Games'), 'grid'),
    { ...page('notices', t('Notifications'), 'bell'), badge: unread },
  ];
  const library: MenuItem[] = [
    lib('sets', t('Flashcards'), 'cards'),
    page('activity', t('Activity'), 'restart'),
    page('classes', t('Classes'), 'school'),
    lib('folders', t('Folders'), 'folder'),
    page('tests', t('Practice tests'), 'list'),
    page('drafts', t('Drafts'), 'edit'),
  ];
  // o'chirilgan jildning belgisi ro'yxatda qolsa ham ko'rsatilmaydi
  const pinned: MenuItem[] = folders
    .filter((f) => pins?.includes(f.id))
    .map((f) => ({ key: f.id, label: f.name, icon: 'pin' as const, go: () => nav('library', undefined, { tab: 'folders', open: f.id }), on: openFolder === f.id }));
  return { main, library, pinned };
}
