'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { cloudEnabled, initCloud } from '@/lib/cloud';
import { hooks, lastSaveOk, useStore } from '@/lib/store';
import { useT } from '@/lib/i18n';
import Auth from '@/screens/Auth';
import { initPwa } from '@/lib/pwa';
import { bindRouter, syncLocation, useRoute } from '@/lib/router';
import TopBar from './TopBar';
import { applyTheme } from '@/lib/theme';
import { useGuestExpired } from '@/lib/guest';
import { refreshPush } from '@/lib/push';
import { initSound } from '@/lib/sound';
import { JOIN_KEY } from '@/lib/groups';
import { nav } from '@/lib/router';
import { BottomNav, DialogHost, ToastHost } from './ui';

const noSubscribe = () => () => {};
const empty = <div className="shell" />;

/**
 * Ilova faqat brauzerda chiziladi: hamma ma'lumot shu qurilmada saqlanadi, serverda ko'rsatadigan narsa yo'q.
 * Serverdan bo'sh qobiq keladi, shu sabab sahifalar oldindan tayyorlanadi va internetsiz ham ochiladi.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);

  useEffect(() => {
    void initCloud();
    initPwa();
    initSound();
  }, []);

  if (!ready) return empty;
  return (
    <Suspense fallback={empty}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const r = useRoute();

  const t = useT();
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => {
    hooks.saved = (ok) => setSaveFailed(!ok);
    setSaveFailed(!lastSaveOk);
  }, []);

  useEffect(() => bindRouter(router), [router]);
  const theme = useStore((s) => s.prefs.theme);
  const uid = useStore((s) => s.profile.id);
  const lang = useStore((s) => s.lang);
  useEffect(() => void refreshPush(), [uid, lang]);
  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;
    const m = matchMedia('(prefers-color-scheme: light)');
    const change = () => applyTheme(theme);
    m.addEventListener('change', change);
    return () => m.removeEventListener('change', change);
  }, [theme]);
  useEffect(() => syncLocation(query ? `${pathname}?${query}` : pathname), [pathname, query]);

  // Hisobga kirmaguncha yoki mehmon rejimi tanlanmaguncha faqat kirish sahifasi (maxfiylik matni va parol tiklash ochiq qoladi)
  const guest = useStore((s) => s.profile.guest);
  const guestMode = useStore((s) => !!s.guestMode);
  // mehmon 1 daqiqadan keyin ro'yxatdan o'tmaguncha davom eta olmaydi
  const guestExpired = useGuestExpired(cloudEnabled && guest && guestMode);
  const closed = cloudEnabled && guest && (!guestMode || guestExpired);
  // taklif havolasi: kod eslab qolinadi, kirgandan keyin guruhga qo'shilish sahifasi ochiladi
  // birinchi chizishdayoq saqlanadi: ichki ekran uni o'qishidan oldin bo'lishi shart
  useState(() => {
    const code = new URLSearchParams(location.search).get('join');
    if (code) localStorage.setItem(JOIN_KEY, code.slice(0, 8));
  });
  useEffect(() => {
    if (!guest && localStorage.getItem(JOIN_KEY) && r.name !== 'groups' && r.name !== 'classes') nav('groups');
  }, [guest]);
  const locked = closed && !['auth', 'reset', 'privacy'].includes(r.name);

  const showNav = !closed && (['home', 'library', 'search', 'profile', 'auth', 'reset', 'privacy', 'admin', 'settings', 'drafts', 'games', 'activity', 'tests', 'groups', 'classes', 'group', 'notices'].includes(r.name) || (r.name === 'edit' && !r.id));
  // planshet va kompyuterda yuqori panel; mashq va tahrirlash ekranlarida chalg'itmaydi
  const showTop = !closed && !['flash', 'learn', 'test', 'match', 'blast', 'edit'].includes(r.name);
  return (
    <div className={`shell ${showNav ? 'with-nav' : ''} ${showTop ? 'with-top' : ''}`} data-route={locked ? 'auth' : r.name}>
      {saveFailed && (
        <p role="alert" className="sticky top-0 z-50 md:top-[72px] bg-[#7a2331] text-white px-4 py-3 text-[15px] leading-snug">
          {t('Device storage is full: new changes may be lost. Stay online until they sync, and remove some pictures.')}
        </p>
      )}
      {showTop && <TopBar />}
      <main key={r.key} className="view">
        {locked ? <Auth start="signin" /> : children}
      </main>
      {showNav && <BottomNav />}
      <ToastHost />
      <DialogHost />
    </div>
  );
}
