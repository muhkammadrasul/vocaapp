import { useEffect, useMemo, useRef, useState } from 'react';
import { currentStreak, dayKey, useStore } from '../lib/store';
import { nav } from '../lib/router';
import { useT } from '../lib/i18n';
import { cloudEnabled, searchPublic } from '../lib/cloud';
import type { StudySet } from '../types';
import { isDue } from '../lib/study';
import { isActive } from '../lib/library';
import { Avatar, Empty, Icon, SetThumb } from '../components/ui';

export default function Home() {
  const t = useT();
  const all = useStore((s) => s.sets);
  const sets = useMemo(() => all.filter(isActive), [all]);
  const me = useStore((s) => s.profile);
  const streak = useStore((s) => s.streak);
  const progress = useStore((s) => s.progress);
  const [now, setNow] = useState(Date.now());
  const [slide, setSlide] = useState(0);
  const [query, setQuery] = useState('');
  // boshqalarning ommaviy to'plamlari (internet bo'lmasa, bo'lim ko'rsatilmaydi)
  const [shared, setShared] = useState<StudySet[]>([]);
  useEffect(() => {
    if (!cloudEnabled) return;
    let live = true;
    searchPublic('').then((r) => live && setShared(r), () => {});
    return () => {
      live = false;
    };
  }, [me.id]);
  const publicSets = shared.filter((x) => !all.some((y) => y.id === x.id)).sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
  const car = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(i);
  }, []);

  const rec = useMemo(() => [...sets].sort((a, b) => b.lastOpened - a.lastOpened), [sets]);
  const jb = rec.slice(0, 3);

  const count = currentStreak(streak);
  const doneToday = streak.last === dayKey();
  const end = new Date();
  end.setHours(24, 0, 0, 0);
  const left = Math.max(0, end.getTime() - now);
  const lh = Math.floor(left / 3_600_000);
  const lm = Math.floor((left % 3_600_000) / 60_000);

  // set with the most previously-studied cards that are due again
  const due = useMemo(() => {
    let best: { id: string; title: string; n: number } | null = null;
    for (const s of sets) {
      const n = s.cards.filter((c) => progress[c.id] && isDue(progress[c.id], now)).length;
      if (n > 0 && (!best || n > best.n)) best = { id: s.id, title: s.title, n };
    }
    return best;
  }, [sets, progress, now]);

  const pill = doneToday ? t('{n}-day streak', { n: count }) : t('{n}-day streak · {h}h {m}m left', { n: count, h: lh, m: lm });

  return (
    <section className="pb-32" style={{ background: 'linear-gradient(180deg,#14125f 0,#0a092d 340px)' }}>
      <div className="flex items-center gap-3 px-5 pb-2.5 pt-[18px] md:hidden">
        <form
          role="search"
          className="relative min-w-0 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            nav('search', undefined, { q: query.trim() });
          }}
        >
          <button type="submit" className="absolute left-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-mute" aria-label={t('Search')}>
            <Icon n="search" s={22} />
          </button>
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Search')}
            aria-label={t('Search')}
            className="w-full rounded-full border border-[#3c3fa8] bg-[#1f1f7a99] py-3 pl-12 pr-4 text-[17px] text-white outline-none placeholder:text-mute focus:border-brand2"
          />
        </form>
        <Avatar name={me.guest ? t('Guest') : me.name} color={me.color} photo={me.photo} ring size={46} onClick={() => nav('profile')} />
      </div>

      {count > 0 && (
        <button onClick={() => nav('profile')} className="mx-5 mt-1 flex w-[calc(100%-40px)] items-center justify-center gap-2 py-1 text-[15px] font-bold text-[#e8f66b]">
          <Icon n="flame" s={20} cls="shrink-0 text-warn" />
          <span className="truncate">{pill}</span>
        </button>
      )}

      {due && (
        <button onClick={() => nav('learn', due.id)} className="mx-5 mt-4 flex w-[calc(100%-40px)] items-center gap-4 rounded-3xl border border-[#3c3fa8] bg-[#1f1f7a99] p-4 text-left">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand text-[20px] font-bold">{due.n}</span>
          <span className="flex-1">
            <b className="block text-[18px]">{t('{n} cards due for review', { n: due.n })}</b>
            <span className="text-[15px] text-mute">{due.title}</span>
          </span>
          <Icon n="arrow" />
        </button>
      )}

      <h2 className="h2 pt-8">{t('Jump back in')}</h2>
      {jb.length === 0 ? (
        <Empty title={t('No sets yet')} sub={t('Create your first set to start studying.')} action={<button className="btn-sm" onClick={() => nav('edit')}>{t('Create a set')}</button>} />
      ) : (
        <>
          <div
            ref={car}
            onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
            className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-5"
          >
            {jb.map((s) => (
              <div
                key={s.id}
                role="link"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && nav('set', s.id)}
                onClick={() => nav('set', s.id)}
                className="flex min-h-[230px] w-full shrink-0 md:w-[calc(50%-6px)] xl:w-[calc((100%-24px)/3)] cursor-pointer snap-start flex-col justify-between rounded-[28px] border border-[#3a3d73] bg-s2 p-6"
              >
                <div>
                  <h3 className="pr-6 text-[26px] font-bold leading-tight">{s.title}</h3>
                  <p className="mt-2.5 text-[18px] text-[#d7dcf5]">{s.lastTest != null ? t('You got {n}% on your last test', { n: s.lastTest }) : t("You haven't taken a test yet")}</p>
                </div>
                <button
                  className="btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    nav('test', s.id);
                  }}
                >
                  {s.lastTest != null ? t('Start another test') : t('Start a test')}
                </button>
              </div>
            ))}
          </div>
          <div className="mb-9 mt-5 flex justify-center gap-2.5 md:invisible" aria-hidden="true">
            {jb.map((_, i) => (
              <i key={i} className={`h-3 w-3 rounded-full transition ${i === slide ? 'bg-[#d9dcff]' : 'bg-[#4a4d85]'}`} />
            ))}
          </div>
        </>
      )}

      {rec.length > 0 && <h2 className="h2">{t('Recents')}</h2>}
      <div className="grid gap-1.5 md:grid-cols-2 xl:grid-cols-3">
        {rec.map((s) => (
          <button key={s.id} onClick={() => nav('set', s.id)} className="flex items-center gap-[18px] px-5 py-3 text-left active:opacity-70">
            <SetThumb cover={s.cover} cls="h-[84px] w-[84px] rounded-[20px]" />
            <span className="min-w-0">
              <b className="block text-[20px] font-semibold leading-tight">{s.title}</b>
              <span className="mt-1.5 block text-[16px] text-mute">
                {t('{n} cards', { n: s.cards.length })} · {s.ownerId === me.id ? t('by you') : t('by {name}', { name: s.ownerName })}
              </span>
            </span>
          </button>
        ))}
      </div>

      {publicSets.length > 0 && (
        <>
          <h2 className="h2 pt-8">{t('Public sets')}</h2>
          <div className="grid gap-1.5 md:grid-cols-2 xl:grid-cols-3">
            {publicSets.map((s) => (
              <button key={s.id} onClick={() => nav('set', s.id)} className="flex items-center gap-[18px] px-5 py-3 text-left active:opacity-70">
                <SetThumb cover={s.cover} cls="h-[68px] w-[68px] rounded-2xl" />
                <span className="min-w-0">
                  <b className="block text-[18px] font-semibold leading-tight">{s.title}</b>
                  <span className="mt-1 block text-[15px] text-mute">
                    {t('{n} cards', { n: s.cards.length })} · {t('by {name}', { name: s.ownerName })}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
