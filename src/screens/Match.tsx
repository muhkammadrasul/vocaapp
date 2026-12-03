import { useEffect, useRef, useState } from 'react';
import { getState, saveMatch } from '../lib/store';
import { back, nav, toSet } from '../lib/router';
import { useT } from '../lib/i18n';
import { useSet } from '../lib/hooks';
import { fmtTime, shuffle } from '../lib/study';
import { Empty, Icon, ModeIcon, PageHeader } from '../components/ui';
import Leaderboard from '../components/Leaderboard';

interface Tile {
  key: string;
  pair: string;
  text: string;
  gone: boolean;
  state: '' | 'sel' | 'bad';
}

export default function Match({ id }: { id: string }) {
  const t = useT();
  const set = useSet(id);
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro');
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [final, setFinal] = useState<{ ms: number; best: boolean } | null>(null);
  const sel = useRef<number | null>(null);
  const lock = useRef(false);
  const t0 = useRef(0);
  const timeouts = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (f: () => void, ms: number) => timeouts.current.push(setTimeout(f, ms));

  useEffect(() => () => timeouts.current.forEach(clearTimeout), []);

  useEffect(() => {
    if (phase !== 'play') return;
    const iv = setInterval(() => setElapsed(performance.now() - t0.current), 100);
    return () => clearInterval(iv);
  }, [phase]);

  if (!set) return <Empty title={t('Set not found')} />;
  if (set.cards.length < 2)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t('Match needs at least 2 cards')} />
      </>
    );

  const start = () => {
    const pool = shuffle(set.cards).slice(0, Math.min(6, set.cards.length));
    setTiles(shuffle(pool.flatMap((c) => [
      { key: c.id + 'a', pair: c.id, text: c.term, gone: false, state: '' as const },
      { key: c.id + 'b', pair: c.id, text: c.def, gone: false, state: '' as const },
    ])));
    sel.current = null;
    lock.current = false;
    t0.current = performance.now();
    setElapsed(0);
    setPhase('play');
  };

  const patch = (idx: number[], p: Partial<Tile>) => setTiles((ts) => ts.map((x, i) => (idx.includes(i) ? { ...x, ...p } : x)));

  const tap = (i: number) => {
    if (lock.current || tiles[i].gone) return;
    if (sel.current === null) {
      sel.current = i;
      patch([i], { state: 'sel' });
      return;
    }
    if (sel.current === i) {
      sel.current = null;
      patch([i], { state: '' });
      return;
    }
    const a = sel.current;
    sel.current = null;
    lock.current = true;
    if (tiles[a].pair === tiles[i].pair) {
      patch([i], { state: 'sel' });
      later(() => {
        patch([a, i], { gone: true });
        lock.current = false;
        const left = tiles.filter((x, k) => !x.gone && k !== a && k !== i).length;
        if (left === 0) {
          const ms = performance.now() - t0.current;
          const prev = getState().matches.filter((m) => m.setId === id).map((m) => m.ms);
          const best = !prev.length || ms < Math.min(...prev);
          saveMatch(id, ms);
          setFinal({ ms, best });
          setPhase('done');
        }
      }, 260);
    } else {
      patch([a, i], { state: 'bad' });
      later(() => {
        patch([a, i], { state: '' });
        lock.current = false;
      }, 420);
    }
  };

  const top = (
    <PageHeader title="Match" onBack={() => toSet(id)} />
  );

  if (phase === 'intro')
    return (
      <section className="pb-12">
        {top}
        <div className="px-6 pt-8 text-center">
          <div className="mb-5 flex justify-center">
            <ModeIcon n="match" size={96} />
          </div>
          <h1 className="mb-2.5 text-[34px] font-bold">Match</h1>
          <p className="mb-8 text-[19px] leading-snug text-mute">{t('Tap a term, then its definition. Clear all pairs as fast as you can!')}</p>
          <button className="btn" onClick={start}>
            {t('Start game')}
          </button>
        </div>
        <div className="mt-8 px-3.5">
          <Leaderboard setId={id} />
        </div>
      </section>
    );

  if (phase === 'done' && final)
    return (
      <section className="pb-12">
        {top}
        <div className="px-5 pt-6 text-center">
          <div className="mb-2 text-[70px]">{final.best ? '🏆' : '🎉'}</div>
          <h1 className="mb-1 text-[38px] font-extrabold tabular-nums">{fmtTime(final.ms)}</h1>
          <p className="mb-7 text-[18px] text-mute">{final.best ? t('New best time!') : t('Nice run!')}</p>
          <div className="mb-7 text-left">
            <Leaderboard setId={id} />
          </div>
          <div className="flex flex-col gap-3">
            <button className="btn" onClick={start}>
              {t('Play again')}
            </button>
            <button className="btn-sec" onClick={() => toSet(id)}>
              {t('Back to set')}
            </button>
          </div>
        </div>
      </section>
    );

  return (
    <section className="pb-10">
      {top}
      <div className="pb-3.5 text-center text-[34px] font-extrabold tabular-nums text-gold" aria-live="off">
        {fmtTime(elapsed)}
      </div>
      <div className="grid grid-cols-3 gap-2.5 px-3.5">
        {tiles.map((tl, i) => (
          <button
            key={tl.key}
            disabled={tl.gone}
            onClick={() => tap(i)}
            style={tl.state === 'bad' ? { animation: 'shake .35s' } : undefined}
            className={`grid min-h-[112px] place-items-center break-words rounded-[18px] border-2 p-2 text-center text-[19px] font-medium leading-tight transition duration-200 active:scale-[0.97] ${
              tl.gone ? 'pointer-events-none scale-50 opacity-0' : tl.state === 'sel' ? 'border-gold bg-[#4a4a2a]' : tl.state === 'bad' ? 'border-bad bg-[#4a1b2a]' : 'border-[#444880] bg-s2'
            }`}
          >
            {tl.text}
          </button>
        ))}
      </div>
      <p className="mt-6 flex items-center justify-center gap-2 text-[14px] text-mute">
        <Icon n="check" s={16} /> {t('{n} pairs left', { n: tiles.filter((x) => !x.gone).length / 2 })}
      </p>
    </section>
  );
}
