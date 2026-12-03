import { useEffect, useRef, useState } from 'react';
import { getState, saveMatch, setPrefs, useStore, recordStudy } from '../lib/store';
import { sfx } from '../lib/sound';
import { back, nav, toSet } from '../lib/router';
import { useT } from '../lib/i18n';
import { useStudySet } from '../lib/hooks';
import { fmtTime, matchLimit, matchPairs, shuffle } from '../lib/study';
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
  const set = useStudySet(id);
  useEffect(() => recordStudy(id), [id]);
  const sound = useStore((s) => s.prefs.sound);
  const [phase, setPhase] = useState<'intro' | 'play' | 'done' | 'timeout'>('intro');
  const [pairs, setPairs] = useState(6);
  const wrong = useRef(0);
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
    const iv = setInterval(() => {
      const spent = performance.now() - t0.current;
      setElapsed(Math.min(spent, matchLimit(pairs)));
      if (spent >= matchLimit(pairs)) {
        timeouts.current.forEach(clearTimeout);
        sfx('bad');
        setPhase('timeout');
      }
    }, 100);
    return () => clearInterval(iv);
  }, [phase, pairs]);

  if (!set) return <Empty title={t('Set not found')} />;
  if (set.cards.length < 2)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t('Match needs at least 2 cards')} />
      </>
    );

  const start = () => {
    timeouts.current.forEach(clearTimeout);
    const n = matchPairs(set.cards.length, window.innerHeight);
    const pool = shuffle(set.cards).slice(0, n);
    setPairs(n);
    wrong.current = 0;
    setFinal(null);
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
      sfx('good');
      patch([i], { state: 'sel' });
      later(() => {
        patch([a, i], { gone: true });
        lock.current = false;
        const left = tiles.filter((x, k) => !x.gone && k !== a && k !== i).length;
        if (left === 0) {
          const ms = performance.now() - t0.current;
          // shaxsiy rekord bir xil juft soni ichida solishtiriladi
          const prev = getState().matches.filter((m) => m.setId === id && (m.pairs ?? 6) === pairs).map((m) => m.ms);
          const best = !prev.length || ms < Math.min(...prev);
          saveMatch(id, ms, pairs);
          sfx('win');
          setFinal({ ms, best });
          setPhase('done');
        }
      }, 260);
    } else {
      wrong.current++;
      sfx('bad');
      patch([a, i], { state: 'bad' });
      later(() => {
        patch([a, i], { state: '' });
        lock.current = false;
      }, 420);
    }
  };

  const top = (
    <PageHeader
      title="Match"
      onBack={() => toSet(id)}
      right={
        <div className="flex">
          {phase === 'play' && (
            <button className="ib" aria-label={t('Restart')} onClick={start}>
              <Icon n="restart" s={22} />
            </button>
          )}
          <button className="ib" aria-label={t('Sound')} aria-pressed={sound} onClick={() => setPrefs({ sound: !sound })}>
            <Icon n={sound ? 'spk' : 'spkOff'} s={22} />
          </button>
        </div>
      }
    />
  );
  const left = tiles.filter((x) => !x.gone).length / 2;
  const stats = (
    <p className="mb-6 text-[17px] text-mute">
      {t('Correct matches: {a} of {b}', { a: pairs - left, b: pairs })} · {t('Wrong tries: {n}', { n: wrong.current })}
    </p>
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
          <p className="mb-2 text-[18px] text-mute">{final.best ? t('New best time!') : t('Nice run!')}</p>
          <p className="mb-6 text-[17px] text-mute">
            {t('Correct matches: {a} of {b}', { a: pairs, b: pairs })} · {t('Wrong tries: {n}', { n: wrong.current })}
          </p>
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

  if (phase === 'timeout')
    return (
      <section className="pb-12">
        {top}
        <div className="px-5 pt-10 text-center">
          <div className="mb-2 text-[70px]">⏰</div>
          <h1 className="mb-3 text-[34px] font-extrabold">{t('Time is up')}</h1>
          {stats}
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
      <div className="text-center text-[34px] font-extrabold tabular-nums text-gold" aria-live="off">
        {fmtTime(elapsed)}
      </div>
      <p className="pb-3.5 text-center text-[13px] text-mute">{t('Limit: {n}s', { n: matchLimit(pairs) / 1000 })}</p>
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
        <Icon n="check" s={16} /> {t('{n} pairs left', { n: left })}
      </p>
    </section>
  );
}
