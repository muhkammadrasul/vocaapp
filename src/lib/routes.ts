/** Ekran nomlari <-> manzillar. Bu faylda import yo'q, shuning uchun testda to'g'ridan-to'g'ri yuklanadi. */
const PATHS: Record<string, string> = {
  home: '/',
  set: '/set',
  edit: '/edit',
  flash: '/study/flashcards',
  learn: '/study/learn',
  test: '/study/test',
  match: '/study/match',
  library: '/library',
  search: '/search',
  profile: '/profile',
  auth: '/auth/sign-in',
  reset: '/auth/reset',
  privacy: '/privacy',
  admin: '/admin',
  settings: '/settings',
  drafts: '/drafts',
  games: '/games',
  activity: '/activity',
  tests: '/tests',
  blast: '/study/blast',
  groups: '/groups',
  classes: '/classes',
  group: '/group',
  notices: '/notifications',
};
const CREATE = '/create';
/** To'plam sahifasida ?id=, qolganlarida ?set= (docs/ARCHITECTURE.md) */
const paramOf = (name: string) => (name === 'set' || name === 'group' ? 'id' : 'set');

export function hrefOf(name: string, id?: string): string {
  if (name === 'edit' && !id) return CREATE;
  const path = PATHS[name] ?? PATHS.home;
  return id ? `${path}?${paramOf(name)}=${encodeURIComponent(id)}` : path;
}

export function routeOf(pathname: string, param: (key: string) => string | null): { name: string; id?: string } {
  if (pathname === CREATE) return { name: 'edit' };
  const name = Object.keys(PATHS).find((k) => PATHS[k] === pathname) ?? 'home';
  return { name, id: param(paramOf(name)) ?? undefined };
}
