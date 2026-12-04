'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { cloudEnabled, initCloud } from '@/lib/cloud';
import { getState } from '@/lib/store';
import { initPwa } from '@/lib/pwa';
import { bindRouter, nav, syncLocation, useRoute } from '@/lib/router';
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

  // Mehmon bosh sahifaga kirganda bir marta ro'yxatdan o'tish so'raladi. Havola orqali to'plam ochilganda
  // yoki internet bo'lmaganda xalaqit bermaydi.
  useEffect(() => {
    if (!cloudEnabled || pathname !== '/' || !getState().profile.guest || !navigator.onLine) return;
    try {
      if (sessionStorage.getItem('vocaapp-welcomed')) return;
      sessionStorage.setItem('vocaapp-welcomed', '1');
    } catch {
      return;
    }
    nav('auth');
  }, []);

  const showNav = ['home', 'library', 'search', 'profile', 'auth', 'reset', 'privacy', 'admin', 'settings'].includes(r.name) || (r.name === 'edit' && !r.id);
  return (
    <div className={showNav ? 'shell with-nav' : 'shell'} data-route={r.name}>
      <main key={r.key} className="view">
        {children}
      </main>
      {showNav && <BottomNav />}
      <ToastHost />
      <DialogHost />
    </div>
  );
}
