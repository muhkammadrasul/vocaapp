import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { nav, useRoute } from '../lib/router';
import { useT } from '../lib/i18n';
import { addFolder, parkNewDraft } from '../lib/store';

// ---------- icons ----------
const P = {
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.4-4 2.8-6 6-6s5.600 2 6 6"/><path d="M16 5.200a3.200 3.200 0 0 1 0 5.800M17.500 14.300c2.100.700 3.300 2.600 3.500 5.700"/>',
  school: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.500V17c3.500 2.500 8.500 2.500 12 0v-5.500M22 9v6"/>',
  bell: '<path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.500h8M8 12.500h5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  cards: '<rect x="4" y="7" width="12" height="14" rx="2.5"/><path d="M8 3.5h8.5A3.5 3.5 0 0 1 20 7v10"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><path d="m14 14 5 5M19 14l-5 5"/>',
  list: '<path d="m4 6.5 1.5 1.5L8.5 5M4 12.5 5.5 14l3-3M4 18.5 5.5 20l3-3M12 6.5h8M12 12.5h8M12 18.5h8"/>',
  pin: '<path d="M9 4h6l-1 6 3.5 3.5h-11L10 10zM12 13.5V21"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  back: '<path d="M19 12H5M11 5l-7 7 7 7"/>',
  x: '<path d="M5 5l14 14M19 5L5 19"/>',
  // tishli g'ildirak
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  spk: '<path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  starF: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="currentColor"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  play: '<path d="M7 4v16l13-8z" fill="currentColor"/>',
  spkOff: '<path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor"/><path d="m16 9 6 6M22 9l-6 6"/>',
  restart: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/>',
  pause: '<path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z" fill="currentColor"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  bookmarkF: '<path d="M6 3h12v18l-6-4-6 4z" fill="currentColor"/>',
  more: '<circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/>',
  home: '<path d="M3 11.5 12 4l9 7.5V21h-6v-6H9v6H3z" fill="currentColor"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 11h18"/>',
  spark:
    '<path d="M10 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z" fill="currentColor"/><path d="M18 14c.3 2.3 1.2 3.2 3.5 3.5-2.3.3-3.2 1.2-3.5 3.5-.3-2.3-1.2-3.2-3.5-3.5 2.3-.3 3.2-1.2 3.5-3.5z" fill="currentColor"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',
  flame: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z" fill="currentColor"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.500-7 10-7 10z" fill="currentColor"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  cardsBig:
    '<rect x="8" y="9" width="17" height="24" rx="4" transform="rotate(-14 16 21) scale(0.6)" style="stroke:rgb(var(--glyph))" stroke-width="3.5"/>',
};
export type IconName = keyof typeof P;

export function Icon({ n, s = 24, cls = '' }: { n: IconName; s?: number; cls?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={s}
      height={s}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cls}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: P[n] }}
    />
  );
}

export const CardsGlyph = () => (
  <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <rect x="8" y="9" width="17" height="24" rx="4" transform="rotate(-14 16 21)" style={{ stroke: 'rgb(var(--glyph))' }} strokeWidth="3.5" />
    <path d="M27 11.5c3.5.5 5.5 3 5 6.5" style={{ stroke: 'rgb(var(--glyph))' }} strokeWidth="3" strokeLinecap="round" />
  </svg>
);

/** To'plam kvadrati: muqova bo'lsa rasm, aks holda kartalar belgisi */
export function SetThumb({ cover, cls = 'h-[68px] w-[68px] rounded-2xl' }: { cover?: string; cls?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden bg-s2 ${cls}`}>
      {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : <CardsGlyph />}
    </span>
  );
}

const MODE: Record<string, string> = {
  flash: '<rect x="3" y="5" width="24" height="18" rx="5" fill="#4255ff"/><rect x="11" y="15" width="24" height="18" rx="5" fill="#5ad4ff"/>',
  learn: '<path d="M19 5a14 14 0 1 0 14 14" stroke="#4255ff" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="31" cy="9" r="3" fill="#5ad4ff"/><circle cx="34" cy="19" r="2" fill="#5ad4ff"/>',
  test: '<path d="M9 5h13l8 8v18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z" fill="#4255ff"/><path d="M22 5v8h8z" fill="#5ad4ff"/><rect x="11" y="19" width="11" height="3" rx="1.5" fill="#fff"/><rect x="11" y="25" width="7" height="3" rx="1.5" fill="#fff"/>',
  match: '<rect x="3" y="5" width="24" height="15" rx="5" fill="#4255ff"/><rect x="9" y="19" width="26" height="14" rx="5" fill="#5ad4ff"/><rect x="8" y="10" width="11" height="3" rx="1.5" fill="#fff"/><rect x="16" y="24" width="10" height="3" rx="1.5" fill="#fff"/>',
  blast: '<path d="M6 24c0-9 8-16 18-16 3 0 5 .5 7 1.5C31 20 26 31 16 31 10 31 6 28 6 24z" fill="#4255ff"/><circle cx="21" cy="17" r="4.5" fill="#fff"/><path d="M6 33l7-8 3 3z" fill="#5ad4ff"/>',
  blocks:
    [0, 1, 2]
      .flatMap((r) => [0, 1, 2].map((c) => `<rect x="${4 + c * 11}" y="${4 + r * 11}" width="9" height="9" rx="2" fill="${(r + c) % 2 ? '#5ad4ff' : r === 0 && c === 2 ? '#fff' : '#4255ff'}"/>`))
      .join(''),
  charms: '<path d="M11 4h16l7 9-15 21L4 13z" fill="#4255ff"/><path d="M13 9h12l4 5-10 14L9 14z" fill="#dff4ff"/>',
};
export function ModeIcon({ n, size = 38 }: { n: keyof typeof MODE; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 38 38" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MODE[n] }} />;
}

// ---------- small components ----------
export function Ring({ p, size, sw, color, track = 'rgb(var(--s3))', children }: { p: number; size: number; sw: number; color: string; track?: string; children?: ReactNode }) {
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: track }} strokeWidth={sw} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0, Math.min(100, p)) / 100)}
          style={{ transition: 'stroke-dashoffset .8s' }}
        />
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}

export function Avatar({ name, color, size = 44, onClick, photo, ring }: { name: string; color: string; size?: number; onClick?: () => void; photo?: string; ring?: boolean }) {
  // rasm yuklanmasa (internet yo'q, o'chirilgan) harf ko'rsatiladi
  const [failed, setFailed] = useState('');
  const Tag: any = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      aria-label={onClick ? 'Profile' : undefined}
      className="grid shrink-0 place-items-center overflow-hidden rounded-full font-bold text-white"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${color}, #a64cff)`, fontSize: size * 0.42, ...(ring ? { boxShadow: `0 0 0 2px rgb(var(--bg)), 0 0 0 5px ${color}` } : {}) }}
    >
      {photo && failed !== photo ? (
        <img src={photo} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" onError={() => setFailed(photo)} />
      ) : (
        (name || '?').trim().charAt(0).toUpperCase()
      )}
    </Tag>
  );
}

export function PageHeader({ title, onBack, right }: { title?: ReactNode; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="flex items-center justify-between px-3 py-3.5">
      {onBack ? (
        <button className="ib" onClick={onBack} aria-label="Back">
          <Icon n="back" s={26} />
        </button>
      ) : (
        <span className="w-11" />
      )}
      <h1 className="text-[20px] font-semibold">{title}</h1>
      <div className="flex min-w-11 justify-end">{right}</div>
    </header>
  );
}

export function Bar({ p }: { p: number }) {
  return (
    <div className="relative h-[5px] bg-s2">
      <i className="absolute inset-y-0 left-0 rounded-r bg-brand2 transition-[width] duration-300" style={{ width: `${Math.max(0, Math.min(100, p))}%` }} />
    </div>
  );
}

export function Empty({ icon, title, sub, action }: { icon?: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="px-8 py-14 text-center">
      <div className="mb-4 flex justify-center opacity-80">{icon ?? <CardsGlyph />}</div>
      <div className="text-[20px] font-semibold">{title}</div>
      {sub && <p className="mt-1.5 text-[16px] text-mute">{sub}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Sozlama qatori: matn va o'chirib-yoqgich */
export function SwitchRow({ label, on, onChange, cls = 'py-3.5' }: { label: string; on: boolean; onChange: (v: boolean) => void; cls?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className={`flex w-full items-center justify-between gap-3 text-left text-[19px] ${cls}`}>
      {label}
      <span className={`relative h-8 w-14 shrink-0 rounded-full transition ${on ? 'bg-ok' : 'bg-s3'}`}>
        <i className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${on ? 'left-7' : 'left-1'}`} />
      </span>
    </button>
  );
}

/** Pastdan chiqadigan sozlamalar oynasi */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useT();
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 md:items-center" onClick={onClose}>
      <div className="max-h-[85dvh] w-full max-w-[560px] overflow-y-auto rounded-t-[28px] bg-s1 p-5 pb-8 md:rounded-[28px]" style={{ animation: 'sheetIn .22s ease' }} onClick={(e) => e.stopPropagation()}>
        <h3 className="mb-3 text-[22px] font-bold">{title}</h3>
        {children}
        <button className="btn mt-3" onClick={onClose}>
          {t('Done')}
        </button>
      </div>
    </div>
  );
}

// ---------- toast + dialogs (iframes block alert/confirm/prompt) ----------
type Listener<T> = (v: T) => void;
let toastL: Listener<string> | null = null;
export const toast = (m: string) => toastL?.(m);

export function ToastHost() {
  const [m, setM] = useState('');
  const [show, setShow] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    toastL = (msg) => {
      setM(msg);
      setShow(true);
      clearTimeout(t.current);
      t.current = setTimeout(() => setShow(false), 2000);
    };
    return () => {
      toastL = null;
    };
  }, []);
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed bottom-28 left-1/2 z-[100] max-w-[86vw] -translate-x-1/2 rounded-full bg-fg px-6 py-3 text-center font-semibold text-bg transition-all duration-200 ${
        show ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
      }`}
    >
      {m}
    </div>
  );
}

interface DialogReq {
  msg: string;
  ok: string;
  danger?: boolean;
  cancel?: string;
  input?: { placeholder?: string; value?: string };
  resolve: (v: string | boolean | null) => void;
}
let dialogL: Listener<DialogReq> | null = null;
export const confirmDialog = (msg: string, ok = 'OK', danger = false, cancel?: string) =>
  new Promise<boolean>((resolve) => (dialogL ? dialogL({ msg, ok, danger, cancel, resolve: (v) => resolve(v === true) }) : resolve(false)));
export const promptDialog = (msg: string, placeholder = '', value = '') =>
  new Promise<string | null>((resolve) =>
    dialogL ? dialogL({ msg, ok: 'OK', input: { placeholder, value }, resolve: (v) => resolve(typeof v === 'string' ? v : null) }) : resolve(null)
  );

export function DialogHost() {
  const t = useT();
  const [req, setReq] = useState<DialogReq | null>(null);
  const [val, setVal] = useState('');
  useEffect(() => {
    dialogL = (r) => {
      setVal(r.input?.value ?? '');
      setReq(r);
    };
    return () => {
      dialogL = null;
    };
  }, []);
  if (!req) return null;
  const close = (v: string | boolean | null) => {
    req.resolve(v);
    setReq(null);
  };
  return (
    <div className="fixed inset-0 z-[110] grid place-items-center bg-black/60 p-6" style={{ animation: 'fadeIn .15s' }} onClick={() => close(req.input ? null : false)}>
      <div role="dialog" aria-modal="true" className="w-full max-w-[400px] rounded-3xl bg-s2 p-6" onClick={(e) => e.stopPropagation()}>
        <p className="mb-4 text-[19px] font-medium leading-snug">{req.msg}</p>
        {req.input && (
          <input
            autoFocus
            className="inp mb-4"
            placeholder={req.input.placeholder}
            value={val}
            onChange={(e) => setVal(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && close(val.trim())}
          />
        )}
        <div className="flex gap-3">
          <button className="btn-sec !py-3" onClick={() => close(req.input ? null : false)}>
            {req.cancel ?? t('Cancel')}
          </button>
          <button className={`btn !py-3 ${req.danger ? '!bg-bad' : ''}`} onClick={() => close(req.input ? val.trim() : true)}>
            {req.ok === 'OK' ? t('OK') : req.ok}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface SheetItem {
  label: string;
  icon?: IconName;
  danger?: boolean;
  onClick: () => void;
}
export function ActionSheet({ items, onClose }: { items: SheetItem[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 md:items-center" style={{ animation: 'fadeIn .15s' }} onClick={onClose}>
      <div className="w-full max-w-[560px] rounded-t-[28px] bg-s1 p-3 pb-8 md:rounded-[28px] md:pb-3" style={{ animation: 'sheetIn .22s ease' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-s3" />
        {items.map((it) => (
          <button
            key={it.label}
            className={`flex w-full items-center gap-4 rounded-2xl px-4 py-4 text-left text-[19px] font-medium active:bg-s2 ${it.danger ? 'text-bad' : ''}`}
            onClick={() => {
              onClose();
              it.onClick();
            }}
          >
            {it.icon && <Icon n={it.icon} s={24} />}
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- bottom nav ----------
export async function createFolder(t: ReturnType<typeof useT>) {
  const name = await promptDialog(t('Folder name'));
  if (!name) return;
  addFolder(name);
  toast(t('Folder created'));
  nav('library', undefined, { tab: 'folders' });
}

export function BottomNav() {
  const r = useRoute();
  const t = useT();
  const [creating, setCreating] = useState(false);
  const choices: { label: string; icon: IconName; go: () => void }[] = [
    { label: t('Flashcard set'), icon: 'plus', go: () => { parkNewDraft(); nav('edit'); } },
    { label: t('Folder'), icon: 'folder', go: () => void createFolder(t) },
  ];
  const items: { name: string; label: string; icon: IconName; go: () => void; on: boolean }[] = [
    { name: 'home', label: t('Home'), icon: 'home', go: () => nav('home'), on: r.name === 'home' },
    { name: 'create', label: t('Create'), icon: 'plus', go: () => setCreating(true), on: r.name === 'edit' && !r.id },
    { name: 'library', label: t('Library'), icon: 'folder', go: () => nav('library'), on: r.name === 'library' || r.name === 'search' },
    { name: 'profile', label: t('Profile'), icon: 'user', go: () => nav('profile'), on: r.name === 'profile' || r.name === 'auth' },
  ];
  return (
    <>
    <nav className="fixed bottom-0 left-1/2 z-50 flex w-full max-w-[560px] -translate-x-1/2 border-t border-line bg-bg/95 px-2 pb-5 pt-2.5 backdrop-blur-md md:hidden" aria-label="Main">
      {items.map((it) => (
        <button key={it.name} onClick={it.go} aria-label={it.label} aria-current={it.on ? 'page' : undefined} className={`flex flex-1 flex-col items-center gap-0.5 py-1 ${it.on ? 'text-fg' : 'text-mute'}`}>
          <Icon n={it.icon} s={28} />
          <span className="text-[12px] font-medium">{it.label}</span>
        </button>
      ))}
    </nav>
    {creating && (
      <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 md:items-center" style={{ animation: 'fadeIn .15s' }} onClick={() => setCreating(false)}>
        <div role="dialog" aria-label={t('Create')} className="w-full max-w-[560px] space-y-3 rounded-t-[28px] bg-s1 p-3 pb-8 md:rounded-[28px] md:pb-3" style={{ animation: 'sheetIn .22s ease' }} onClick={(e) => e.stopPropagation()}>
          <div className="mx-auto h-1.5 w-10 rounded-full bg-s3" />
          {choices.map((c) => (
            <button
              key={c.label}
              className="flex w-full items-center gap-4 rounded-3xl bg-s2 px-6 py-6 text-left text-[19px] font-semibold active:brightness-90"
              onClick={() => {
                setCreating(false);
                c.go();
              }}
            >
              <Icon n={c.icon} s={30} cls="text-brand2" />
              {c.label}
            </button>
          ))}
        </div>
      </div>
    )}
    </>
  );
}
