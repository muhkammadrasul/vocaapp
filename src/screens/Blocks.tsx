import { useEffect, useMemo, useRef, useState } from 'react';
import { getState, saveBest } from '../lib/store';
import { back, nav, toSet } from '../lib/router';
import { useT } from '../lib/i18n';
import { useSet } from '../lib/hooks';
import { mcOptions, shuffle } from '../lib/study';
import type { Card } from '../types';
import { Empty, ModeIcon, PageHeader } from '../components/ui';

const TIME = 60;
const COLORS = ['#4255ff', '#5ad4ff', '#a64cff', '#2ed39b', '#ffcd1f', '#ff8a3d'];

/** Blocks: 60 seconds. Each right answer adds a block to your tower, each wrong one knocks a block off. */
export default function Blocks({ id }: { id: string }) {
  const t = useT();
  const set = useSet(id);
  const [phase, setPhase] = useState<'intro' | 'play' | 'over'>('intro');
  const [left, setLeft] = useState(TIME);
  const [tower, setTower] = useState(0);
  const [peak, setPeak] = useState(0);
  const [q, setQ] = useState<Card | null>(null);
  const [flash, setFlash] = useState<{ id: string; ok: boolean } | null>(null);
  const order = useRef<Card[]>([]);
  const pos = useRef(0);
  const best = useRef(getState().blocksBest[id] ?? 0);
  const towerRef = useRef(0);
  const peakRef = useRef(0);
  const lockRef = useRef(false);

  const options = useMemo(() => (set && q ? mcOptions(set, q) : []), [q?.id, pos.current]);

  const next = () => {
    if (!set) return;
    if (pos.current >= order.current.length) {
      order.current = shuffle(set.cards);
      pos.current = 0;
    }
    setQ(order.current[pos.current++]);
    setFlash(null);
    lockRef.current = false;
  };

  const start = () => {
    if (!set) return;
    order.current = shuffle(set.cards);
    pos.current = 0;
    towerRef.current = 0;
    peakRef.current = 0;
    setTower(0);
    setPeak(0);
    setLeft(TIME);
    setPhase('play');
    next();
  };

  useEffect(() => {
    if (phase !== 'play') return;
    let l = TIME;
    const iv = setInterval(() => {
      l -= 1;
      setLeft(l);
      if (l <= 0) {
        clearInterval(iv);
        best.current = Math.max(best.current, peakRef.current);
        saveBest('blocks', id, peakRef.current);
        setPhase('over');
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [phase]);

  const choose = (c: Card) => {
    if (!q || lockRef.current) return;
    lockRef.current = true;
    const ok = c.id === q.id;
    towerRef.current = ok ? towerRef.current + 1 : Math.max(0, towerRef.current - 1);
    peakRef.current = Math.max(peakRef.current, towerRef.current);
    setTower(towerRef.current);
    setPeak(peakRef.current);
    setFlash({ id: c.id, ok });
    setTimeout(next, ok ? 350 : 700);
  };

  if (!set) return <Empty title={t('Set not found')} />;
  if (set.cards.length < 2)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t('Blocks needs at least 2 cards')} />
      </>
    );

  const head = <PageHeader title="Blocks" onBack={() => toSet(id)} />;

  if (phase !== 'play')
    return (
      <section className="pb-12">
        {head}
        <div className="px-6 pt-8 text-center">
          <div className="mb-5 flex justify-center">
            <ModeIcon n="blocks" size={96} />
          </div>
          {phase === 'over' ? (
            <>
              <h1 className="mb-1 text-[34px] font-extrabold">{t("Time's up!")}</h1>
              <p className="mb-1 text-[22px]">{t('Tallest tower: {n}', { n: peak })}</p>
              <p className="mb-8 text-[17px] text-mute">{t('Best: {n}', { n: best.current })}</p>
            </>
          ) : (
            <>
              <h1 className="mb-2.5 text-[34px] font-bold">Blocks</h1>
              <p className="mb-2 text-[19px] leading-snug text-mute">{t('Answer correctly to stack a block. A wrong answer knocks one off. You have 60 seconds.')}</p>
              <p className="mb-8 text-[17px] text-mute">{t('Best: {n}', { n: best.current })}</p>
            </>
          )}
          <button className="btn" onClick={start}>
            {phase === 'over' ? t('Play again') : t('Start game')}
          </button>
        </div>
      </section>
    );

  const bh = Math.min(26, 210 / Math.max(1, tower));

  return (
    <section className="pb-10">
      {head}
      <div className="flex items-center justify-between px-5 pb-3">
        <div className={`text-[28px] font-extrabold tabular-nums ${left <= 10 ? 'text-bad' : 'text-gold'}`} aria-label={t('{n} seconds left', { n: left })}>
          {left}s
        </div>
        <div className="text-[18px] text-mute">
          {t('Tower')}: <b className="text-white">{tower}</b>
        </div>
      </div>
      {q && (
        <div className="px-5">
          <div className="rounded-[26px] bg-s2 p-5">
            <h2 className="mb-4 text-[28px] font-semibold leading-tight">{q.term}</h2>
            <div className="flex flex-col gap-2.5">
              {options.map((o) => {
                const cls = flash ? (o.id === q.id ? 'good' : flash.id === o.id ? 'bad' : '') : '';
                return (
                  <button key={o.id} className={`opt ${cls}`} onClick={() => choose(o)}>
                    {o.def}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <div className="mx-5 mt-5 flex h-[230px] items-end justify-center overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-[#12124a] to-[#0a092d] pb-2" aria-hidden="true">
        <div className="flex w-32 flex-col-reverse">
          {Array.from({ length: tower }, (_, i) => (
            <div key={i} style={{ height: bh, background: COLORS[i % COLORS.length], marginInline: (i % 3) * 2 - 2 }} className="rounded-md border border-black/20" />
          ))}
        </div>
      </div>
    </section>
  );
}
