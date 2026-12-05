import { useEffect, useState } from 'react';
import { nav, useRoute } from '../lib/router';
import { useT } from '../lib/i18n';
import { parkNewDraft, useStore } from '../lib/store';
import { refreshUnread, useUnread } from '../lib/groups';
import { cloudEnabled } from '../lib/cloud';
import FeedbackBox from './FeedbackBox';
import { MenuItem, useMenu } from './menu';
import { Avatar, createFolder, Icon, IconName } from './ui';

/** Planshet va kompyuter: yuqori panel (menyu, qidiruv, "+", hisob) va chapdan ochiladigan menyu. */
export default function TopBar() {
  const t = useT();
  const r = useRoute();
  const me = useStore((s) => s.profile);
  const { main, library, pinned } = useMenu();
  const [open, setOpen] = useState(false);
  const [plus, setPlus] = useState(false);
  const [q, setQ] = useState('');
  const [feedback, setFeedback] = useState(false);
  const unread = useUnread();
  useEffect(() => void refreshUnread(), [r.key, me.id]);

  const close = () => {
    setOpen(false);
    setPlus(false);
  };
  useEffect(close, [r.key]);
  useEffect(() => {
    if (!open && !plus) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, plus]);

  const create: { label: string; icon: IconName; go: () => void }[] = [
    {
      label: t('Flashcard set'),
      icon: 'cards',
      go: () => {
        parkNewDraft();
        nav('edit');
      },
    },
    { label: t('Folder'), icon: 'folder', go: () => void createFolder(t) },
    { label: t('Study group'), icon: 'people', go: () => nav('groups', undefined, { create: true }) },
  ];

  const row = (it: MenuItem) => (
    <button
      key={it.key}
      aria-current={it.on ? 'page' : undefined}
      onClick={() => {
        close();
        it.go();
      }}
      className={`flex w-full shrink-0 items-center gap-4 rounded-xl px-4 py-3 text-left text-[16px] font-semibold hover:bg-s1 ${it.on ? 'bg-s1' : ''}`}
    >
      <Icon n={it.icon} s={24} cls="shrink-0" />
      <span className="min-w-0 truncate">{it.label}</span>
      {!!it.badge && <b className="ml-auto grid h-6 min-w-6 place-items-center rounded-full bg-bad px-1.5 text-[13px]">{it.badge > 99 ? '99+' : it.badge}</b>}
    </button>
  );
  const line = <hr className="my-3 shrink-0 border-line" />;

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-[60] hidden h-[72px] items-center gap-4 bg-bg px-4 md:flex">
        <button className="ib relative shrink-0" aria-label={t('Menu')} aria-expanded={open} onClick={() => setOpen(true)}>
          <Icon n="menu" s={28} />
          {unread > 0 && <i className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-bad" />}
        </button>
        <form
          role="search"
          className="relative mx-auto min-w-0 max-w-[760px] flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            nav('search', undefined, { q: q.trim() });
          }}
        >
          <Icon n="search" s={20} cls="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute" />
          <input
            type="search"
            enterKeyHint="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('Search')}
            aria-label={t('Search')}
            className="w-full rounded-xl bg-s1 py-3 pl-12 pr-4 text-[16px] text-fg outline-none placeholder:text-mute focus:ring-2 focus:ring-brand2"
          />
        </form>
        <div className="relative shrink-0">
          <button className="grid h-12 w-12 place-items-center rounded-full bg-brand active:brightness-90" aria-label={t('Create')} aria-haspopup="menu" aria-expanded={plus} onClick={() => setPlus((v) => !v)}>
            <Icon n="plus" s={24} />
          </button>
          {plus && (
            <>
              <div className="fixed inset-0" onClick={() => setPlus(false)} />
              <div role="menu" className="absolute right-0 top-full mt-2 w-[250px] rounded-3xl border border-line bg-bg p-2 shadow-2xl" style={{ animation: 'fadeIn .12s' }}>
                {create.map((c) => (
                  <button
                    key={c.label}
                    role="menuitem"
                    className="flex w-full items-center gap-5 rounded-2xl px-5 py-3.5 text-left text-[17px] font-semibold hover:bg-s1"
                    onClick={() => {
                      setPlus(false);
                      c.go();
                    }}
                  >
                    <Icon n={c.icon} s={24} cls="text-mute" />
                    {c.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <Avatar name={me.guest ? t('Guest') : me.name} color={me.color} photo={me.photo} size={46} onClick={() => nav('profile')} />
      </header>

      {feedback && (
        <div className="fixed inset-0 z-[90] hidden items-center justify-center bg-black/55 p-4 md:flex" onClick={() => setFeedback(false)}>
          <div role="dialog" aria-label={t('Suggestions and complaints')} className="w-full max-w-[520px] rounded-[28px] bg-s2" onClick={(e) => e.stopPropagation()}>
            <h3 className="px-5 pt-5 text-[22px] font-bold">{t('Suggestions and complaints')}</h3>
            <FeedbackBox onClose={() => setFeedback(false)} />
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[70] hidden bg-black/50 md:block" onClick={() => setOpen(false)}>
          <aside aria-label={t('Menu')} className="flex h-full w-[300px] flex-col gap-1 overflow-y-auto border-r border-line bg-bg px-3 pb-6" style={{ animation: 'fadeIn .15s' }} onClick={(e) => e.stopPropagation()}>
            <div className="flex h-[72px] shrink-0 items-center px-1">
              <button className="ib" aria-label={t('Close')} onClick={() => setOpen(false)}>
                <Icon n="menu" s={28} />
              </button>
            </div>
            {main.map(row)}
            {line}
            <h2 className="px-4 pb-1 text-[16px] font-bold">{t('Your library')}</h2>
            {library.map(row)}
            {line}
            <h2 className="px-4 pb-1 text-[16px] font-bold">{t('Pinned')}</h2>
            {pinned.map(row)}
            <button
              className="flex w-full shrink-0 items-center gap-4 rounded-xl px-4 py-3 text-left text-[16px] font-semibold hover:bg-s1"
              onClick={() => {
                setOpen(false);
                void createFolder(t);
              }}
            >
              <Icon n="plus" s={24} />
              {t('New folder')}
            </button>
            {cloudEnabled && (
              <>
                {line}
                <button
                  className="flex w-full shrink-0 items-center gap-4 rounded-xl px-4 py-3 text-left text-[16px] font-semibold hover:bg-s1"
                  onClick={() => {
                    setOpen(false);
                    // xabar yuborish uchun hisob kerak
                    if (me.guest) nav('auth');
                    else setFeedback(true);
                  }}
                >
                  <Icon n="chat" s={24} />
                  {t('Suggestions and complaints')}
                </button>
              </>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
