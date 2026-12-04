'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { initCloud } from '@/lib/cloud';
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

  const showNav = ['home', 'library', 'search', 'profile', 'auth', 'reset', 'privacy', 'admin'].includes(r.name) || (r.name === 'edit' && !r.id);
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
