'use client';

/**
 * Ilova navigatsiyasi. Ekranlar avvalgidek nav() / back() / useRoute() chaqiradi, ichida Next.js router ishlaydi.
 * Qo'shimcha ma'lumot (masalan, takrorlanadigan kartalar ro'yxati) manzilga yozilmaydi, xotirada turadi.
 * sessionStorage'ga faqat yo'lda yoziladi: internetsiz Next.js sahifani to'liq qayta yuklasa, ro'yxat yo'qolmaydi.
 */
import { usePathname, useSearchParams } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { hrefOf, routeOf } from './routes';

export interface Route {
  name: string;
  id?: string;
  extra?: any;
  /** Ekranni qayta yaratish uchun: manzil yoki "qayta boshlash" o'zgarsa yangilanadi */
  key: string;
}

interface AppRouter {
  push(href: string): void;
  replace(href: string): void;
}
let appRouter: AppRouter | null = null;
export const bindRouter = (r: AppRouter) => {
  appRouter = r;
};

// ---------- qo'shimcha ma'lumot ----------
const EXTRA = 'studycards-nav:';
const extras = new Map<string, unknown>();

/** `onTheWay`: boshqa manzilga ketilyapti (xuddi shu ekranda qolinsa, saqlashning keragi yo'q) */
function setExtra(href: string, extra: unknown, onTheWay: boolean) {
  extras.set(href, extra);
  try {
    if (extra === undefined || !onTheWay) sessionStorage.removeItem(EXTRA + href);
    else sessionStorage.setItem(EXTRA + href, JSON.stringify(extra));
  } catch {
    /* saqlab bo'lmasa, xotiradagi nusxa yetarli */
  }
}

/** Bir xil manzil uchun har doim bitta obyekt qaytadi (ekranlar uni useMemo bog'liqligi sifatida ishlatadi) */
function getExtra(href: string): any {
  if (!extras.has(href)) {
    let value: unknown;
    try {
      const raw = sessionStorage.getItem(EXTRA + href);
      value = raw ? JSON.parse(raw) : undefined;
    } catch {
      value = undefined;
    }
    extras.set(href, value);
  }
  return extras.get(href);
}

// ---------- tarix ----------
let stack: string[] = [];
let pending: 'push' | 'replace' | null = null;

/** Manzil o'zgargach chaqiriladi: ilova ichidagi tarixni brauzer tarixi bilan moslaydi */
export function syncLocation(href: string) {
  // yetib keldik: vaqtinchalik nusxa kerak emas, aks holda keyingi qayta yuklashda eski ro'yxat qaytardi
  try {
    sessionStorage.removeItem(EXTRA + href);
  } catch {
    /* saqlash o'chirilgan bo'lishi mumkin */
  }
  if (!stack.length) stack = [href];
  else if (stack[stack.length - 1] !== href) {
    if (pending === 'replace') stack[stack.length - 1] = href;
    else if (pending === 'push') stack.push(href);
    else {
      // brauzerning orqaga / oldinga tugmasi
      const i = stack.lastIndexOf(href);
      stack = i >= 0 ? stack.slice(0, i + 1) : [...stack, href];
    }
  }
  pending = null;
}

let restarts = 0;
const subs = new Set<() => void>();
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

export function nav(name: string, id?: string, extra?: unknown, replace = false) {
  const href = hrefOf(name, id);
  const here = href === location.pathname + location.search;
  setExtra(href, extra, !here);
  if (here) {
    // xuddi shu ekran: manzil o'zgarmaydi, ekran boshidan yaratiladi
    restarts++;
    subs.forEach((f) => f());
    window.scrollTo(0, 0);
    return;
  }
  pending = replace ? 'replace' : 'push';
  if (!appRouter) location.assign(href);
  else if (replace) appRouter.replace(href);
  else appRouter.push(href);
}

export function back(fallback = 'home') {
  if (stack.length > 1) history.back();
  else nav(fallback, undefined, undefined, true);
}

/** Avval o'tilgan ekranga qaytadi (tarix toza qoladi); bo'lmasa joriy yozuvni almashtiradi. */
export function backTo(name: string, id?: string) {
  const idx = stack.lastIndexOf(hrefOf(name, id));
  if (idx >= 0 && idx < stack.length - 1) history.go(idx - (stack.length - 1));
  else nav(name, id, undefined, true);
}
export const toSet = (id: string) => backTo('set', id);
export const toHome = () => backTo('home');

export function useRoute(): Route {
  const pathname = usePathname();
  const params = useSearchParams();
  const restart = useSyncExternalStore(subscribe, () => restarts, () => 0);
  const query = params.toString();
  const href = query ? `${pathname}?${query}` : pathname;
  const { name, id } = routeOf(pathname, (k) => params.get(k));
  return { name, id, extra: typeof window === 'undefined' ? undefined : getExtra(href), key: `${href}#${restart}` };
}
