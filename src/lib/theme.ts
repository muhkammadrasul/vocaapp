import type { Prefs } from '../types';

/** Mavzuni sahifaga qo'llaydi. layout.tsx dagi boshlang'ich skript ham shu qoida bilan ishlaydi. */
export function applyTheme(theme: Prefs['theme']) {
  const light = theme === 'light' || (theme === 'system' && matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', light ? '#f6f7fb' : '#0a092d');
}

/** birinchi chizishdan oldin ishlaydi, shunda qorong'i fon "chaqnab" ketmaydi */
export const THEME_SCRIPT = `try{var p=(JSON.parse(localStorage.getItem('studycards-v1'))||{}).prefs||{};document.documentElement.dataset.theme=p.theme==='light'||(p.theme==='system'&&matchMedia('(prefers-color-scheme: light)').matches)?'light':'dark'}catch(e){}`;
