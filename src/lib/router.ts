import { useSyncExternalStore } from 'react';

/** Tiny hash router. Routes look like #home, #set-<id>, #flash-<id>. Extra (non-URL) data rides along in memory. */
export interface Route {
  name: string;
  id?: string;
  extra?: any;
  key: number;
}

const VALID = new Set(['home', 'set', 'edit', 'flash', 'learn', 'test', 'match', 'blast', 'blocks', 'library', 'search', 'profile', 'auth']);
const extras: Record<string, any> = {};
let kc = 0;
const hashOf = (name: string, id?: string) => (id ? `${name}-${id}` : name);

function parse(raw: string): Route {
  const h = raw.replace(/^#/, '');
  const i = h.indexOf('-');
  const name = i < 0 ? h : h.slice(0, i);
  const id = i < 0 ? undefined : h.slice(i + 1);
  if (!VALID.has(name)) return { name: 'home', key: ++kc };
  return { name, id, extra: extras[h], key: ++kc };
}

const readHash = () => {
  try {
    return location.hash;
  } catch {
    return '';
  }
};

let route: Route = parse(readHash());
let stack: string[] = [hashOf(route.name, route.id)];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function nav(name: string, id?: string, extra?: any, replace = false) {
  const h = hashOf(name, id);
  extras[h] = extra;
  route = { name, id, extra, key: ++kc };
  if (replace) stack[stack.length - 1] = h;
  else stack.push(h);
  try {
    if (readHash() !== '#' + h) {
      if (replace) location.replace('#' + h);
      else location.hash = h;
    }
  } catch {
    /* sandboxed frame: in-memory route still works */
  }
  emit();
  try {
    window.scrollTo(0, 0);
  } catch {
    /* ignore */
  }
}

/** Pop the history stack to entry `idx`. Falls back to in-memory routing if the hash cannot be changed (sandboxed frames). */
function popTo(idx: number) {
  const target = stack[idx];
  const before = route.key;
  try {
    history.go(idx - (stack.length - 1));
  } catch {
    /* handled by the timeout below */
  }
  setTimeout(() => {
    if (route.key === before) {
      stack = stack.slice(0, idx + 1);
      route = parse(target);
      emit();
    }
  }, 250);
}

export function back(fallback = 'home') {
  if (stack.length > 1) popTo(stack.length - 2);
  else nav(fallback, undefined, undefined, true);
}

/** Return to a page we already passed through (keeps the history clean); otherwise replace the current entry. */
export function backTo(name: string, id?: string) {
  const h = hashOf(name, id);
  const idx = stack.lastIndexOf(h);
  if (idx >= 0 && idx < stack.length - 1) popTo(idx);
  else nav(name, id, undefined, true);
}
export const toSet = (id: string) => backTo('set', id);
export const toHome = () => backTo('home');

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const h = readHash().replace(/^#/, '');
    if (h === hashOf(route.name, route.id)) return;
    const idx = stack.lastIndexOf(h);
    if (idx >= 0) stack = stack.slice(0, idx + 1);
    else stack.push(h);
    route = parse(h);
    emit();
    try {
      window.scrollTo(0, 0);
    } catch {
      /* ignore */
    }
  });
}

export const useRoute = (): Route =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => route
  );
