import { useState } from 'react';
import { back } from '../lib/router';
import { useT } from '../lib/i18n';
import { currentStreak, dayKey, useStore } from '../lib/store';
import { Icon, PageHeader } from '../components/ui';

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** O'qilgan kunlar, so'nggi hafta va natijalar tarixi */
export default function Activity() {
  const t = useT();
  const sets = useStore((s) => s.sets);
  const tests = useStore((s) => s.tests);
  const matches = useStore((s) => s.matches);
  const streak = useStore((s) => s.streak);
  const [shift, setShift] = useState(0);

  const events = [
    ...tests.map((x) => ({ id: x.id, at: x.at, set: x.setId, text: `Test · ${x.score}/${x.total}` })),
    ...matches.map((x) => ({ id: x.id, at: x.at, set: x.setId, text: `Match · ${(x.ms / 1000).toFixed(1)}s` })),
  ].sort((a, b) => b.at - a.at);

  const studied = new Set([...(streak.days ?? []), ...events.map((e) => dayKey(new Date(e.at)))]);
  const count = currentStreak(streak);
  if (count && streak.last) {
    const [y, m, d] = streak.last.split('-').map(Number);
    for (let k = 0; k < count; k++) studied.add(dayKey(new Date(y, m - 1, d - k)));
  }

  const today = new Date();
  const week = Array.from({ length: 7 }, (_, k) => {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + k);
    return { day, n: events.filter((e) => dayKey(new Date(e.at)) === dayKey(day)).length };
  });
  const top = Math.max(1, ...week.map((x) => x.n));

  const first = new Date(today.getFullYear(), today.getMonth() + shift, 1);
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const month = Array.from({ length }, (_, k) => new Date(first.getFullYear(), first.getMonth(), k + 1));
  const inMonth = month.filter((d) => studied.has(dayKey(d))).length;

  const card = 'rounded-3xl bg-s1 p-4';
  return (
    <section className="pb-32">
      <PageHeader title={t('Activity')} onBack={() => back()} />
      <div className="space-y-4 px-5">
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              [t('Day streak'), count],
              [t('Days studied this month'), inMonth],
              [t('Tests and games'), events.length],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="rounded-2xl bg-s2 p-3 text-center">
              <div className="text-[26px] font-extrabold">{n}</div>
              <div className="text-[12px] leading-tight text-mute">{label}</div>
            </div>
          ))}
        </div>

        <div className={card}>
          <h2 className="mb-3 text-[18px] font-bold">{t('Tests and games in the last 7 days')}</h2>
          <div className="flex items-end gap-2">
            {week.map(({ day, n }) => (
              <div key={dayKey(day)} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[13px] text-mute">{n}</span>
                <span className="flex h-24 w-full items-end overflow-hidden rounded-lg bg-s2">
                  <i className="block w-full bg-brand" style={{ height: `${(n / top) * 100}%` }} />
                </span>
                <span className="text-[12px] font-bold text-mute">{DAYS[day.getDay()]}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={card}>
          <div className="mb-2 flex items-center justify-between">
            <button className="ib" aria-label={t('Previous month')} onClick={() => setShift((v) => v - 1)}>
              <Icon n="back" s={22} />
            </button>
            <b className="text-[18px] tabular-nums">
              {String(first.getMonth() + 1).padStart(2, '0')}.{first.getFullYear()}
            </b>
            <button className="ib disabled:opacity-30" aria-label={t('Next month')} disabled={shift >= 0} onClick={() => setShift((v) => v + 1)}>
              <Icon n="arrow" s={22} />
            </button>
          </div>
          <div className="grid grid-cols-7 justify-items-center gap-y-1.5">
            {DAYS.map((d, i) => (
              <span key={i} className="text-[12px] font-bold text-mute">
                {d}
              </span>
            ))}
            {Array.from({ length: first.getDay() }, (_, i) => (
              <span key={'gap' + i} />
            ))}
            {month.map((d) => (
              <span key={d.getDate()} className={`grid h-9 w-9 place-items-center rounded-full text-[14px] font-semibold ${studied.has(dayKey(d)) ? 'bg-brand' : ''} ${dayKey(d) === dayKey(today) ? 'ring-2 ring-white' : ''}`}>
                {d.getDate()}
              </span>
            ))}
          </div>
        </div>

        <h2 className="pt-2 text-[20px] font-bold">{t('History')}</h2>
        {events.length === 0 && <p className="text-mute">{t('Nothing here yet')}</p>}
        <ul className="space-y-2">
          {events.slice(0, 30).map((e) => (
            <li key={e.id} className="flex justify-between gap-3 rounded-2xl bg-s1 px-4 py-3">
              <span className="min-w-0 truncate">{sets.find((s) => s.id === e.set)?.title ?? '—'}</span>
              <span className="shrink-0 text-mute">
                {e.text} · {new Date(e.at).toLocaleDateString()}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
