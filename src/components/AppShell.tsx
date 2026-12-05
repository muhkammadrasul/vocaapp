'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { cloudEnabled, initCloud } from '@/lib/cloud';
import { useStore } from '@/lib/store';
import Auth from '@/screens/Auth';
import { initPwa } from '@/lib/pwa';
import { bindRouter, syncLocation, useRoute } from '@/lib/router';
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

  useEffect(() => bindRouter(router), [router]);
  useEffect(() => syncLocation(query ? `${pathname}?${query}` : pathname), [pathname, query]);

  // Hisobga kirmaguncha faqat kirish sahifasi (maxfiylik matni va parol tiklash ochiq qoladi)
  const guest = useStore((s) => s.profile.guest);
  const locked = cloudEnabled && guest && !['auth', 'reset', 'privacy'].includes(r.name);

  const showNav = !(cloudEnabled && guest) && (['home', 'library', 'search', 'profile', 'auth', 'reset', 'privacy', 'admin', 'settings', 'drafts'].includes(r.name) || (r.name === 'edit' && !r.id));
  return (
    <div className={showNav ? 'shell with-nav' : 'shell'} data-route={locked ? 'auth' : r.name}>
      <main key={r.key} className="view">
        {locked ? <Auth start="signin" /> : children}
      </main>
      {showNav && <BottomNav />}
      <ToastHost />
      <DialogHost />
    </div>
  );
}
