import { useEffect, useMemo, useRef, useState } from 'react';
import { getState, saveBest } from '../lib/store';
import { back, nav, toSet } from '../lib/router';
import { useT } from '../lib/i18n';
import { useSet } from '../lib/hooks';
import { shuffle } from '../lib/study';
import type { Card } from '../types';
import { Empty, Icon, ModeIcon, PageHeader } from '../components/ui';

interface Round {
  card: Card;
  bubbles: { card: Card; lane: number; delay: number }[];
}

/** Blast: the definition is shown; tap the falling term bubble that matches before it reaches the ground. */
export default function Blast({ id }: { id: string }) {
  const t = useT();
  const set = useSet(id);
  const [phase, setPhase] = useState<'intro' | 'play' | 'over'>('intro');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [round, setRound] = useState<Round | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [rkey, setRkey] = useState(0);
  const [h, setH] = useState(420);
  const area = useRef<HTMLDivElement>(null);
  const order = useRef<Card[]>([]);
  const pos = useRef(0);
  const best = useRef(getState().blastBest[id] ?? 0);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);

  useEffect(() => {
    if (phase === 'play' && area.current) setH(area.current.clientHeight);
  }, [phase]);

  const nextRound = () => {
    if (!set) return;
    if (pos.current >= order.current.length) {
      order.current = shuffle(set.cards);
      pos.current = 0;
    }
    const card = order.current[pos.current++];
    const others = shuffle(set.cards.filter((c) => c.id !== card.id && c.term !== card.term)).slice(0, 3);
    const lanes = shuffle([0, 1, 2, 3]).slice(0, others.length + 1);
    const list = shuffle([card, ...others]).map((c, i) => ({ card: c, lane: lanes[i], delay: Math.random() * 1.1 }));
    setRound({ card, bubbles: list });
    setHidden([]);
    setRkey((k) => k + 1);
  };

  const start = () => {
    if (!set) return;
    order.current = shuffle(set.cards);
    pos.current = 0;
    scoreRef.current = 0;
    livesRef.current = 3;
    setScore(0);
    setLives(3);
    setPhase('play');
    nextRound();
  };

  const lose = () => {
    livesRef.current -= 1;
    setLives(livesRef.current);
    if (livesRef.current <= 0) {
      best.current = Math.max(best.current, scoreRef.current);
      saveBest('blast', id, scoreRef.current);
      setPhase('over');
      return true;
    }
    return false;
  };

  const pick = (b: Round['bubbles'][number]) => {
    if (!round || hidden.includes(b.card.id)) return;
    if (b.card.id === round.card.id) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      nextRound();
    } else {
      setHidden((x) => [...x, b.card.id]);
      lose();
    }
  };

  const missed = () => {
    if (!lose()) nextRound();
  };

  // falling gets faster as the score rises
  const duration = useMemo(() => Math.max(4.5, 10 - score * 0.35), [score, rkey]);

  if (!set) return <Empty title={t('Set not found')} />;
  if (set.cards.length < 4)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t('Blast needs at least 4 cards')} />
      </>
    );

  const head = <PageHeader title="Blast" onBack={() => toSet(id)} />;

  if (phase !== 'play')
    return (
      <section className="pb-12">
        {head}
        <div className="px-6 pt-8 text-center">
          <div className="mb-5 flex justify-center">
            <ModeIcon n="blast" size={96} />
          </div>
          {phase === 'over' ? (
            <>
              <h1 className="mb-1 text-[34px] font-extrabold">{t('Game over')}</h1>
              <p className="mb-1 text-[22px]">{t('Score: {n}', { n: score })}</p>
              <p className="mb-8 text-[17px] text-mute">{t('Best: {n}', { n: best.current })}</p>
            </>
          ) : (
            <>
              <h1 className="mb-2.5 text-[34px] font-bold">Blast</h1>
              <p className="mb-2 text-[19px] leading-snug text-mute">{t('A definition appears at the top. Tap the matching term before it hits the ground. 3 lives!')}</p>
              <p className="mb-8 text-[17px] text-mute">{t('Best: {n}', { n: best.current })}</p>
            </>
          )}
          <button className="btn" onClick={start}>
            {phase === 'over' ? t('Play again') : t('Start game')}
          </button>
        </div>
      </section>
    );

  return (
    <section className="flex h-[100dvh] flex-col overflow-hidden">
      {head}
      <div className="flex items-center justify-between px-5 pb-2">
        <div className="flex gap-1.5 text-warn" aria-label={t('Lives: {n}', { n: lives })}>
          {[0, 1, 2].map((i) => (
            <Icon key={i} n="heart" s={26} cls={i < lives ? '' : 'opacity-25'} />
          ))}
        </div>
        <div className="text-[26px] font-extrabold tabular-nums">{score}</div>
      </div>
      {round && (
        <div className="mx-4 mb-2 rounded-2xl bg-s2 px-5 py-3.5 text-center text-[24px] font-semibold" aria-live="polite">
          {round.card.def}
        </div>
      )}
      <div ref={area} className="relative mx-4 mb-6 min-h-0 flex-1 overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-[#12124a] to-[#0a092d]">
        {round?.bubbles.map((b) => {
          const isRight = b.card.id === round.card.id;
          return (
            <button
              key={rkey + b.card.id}
              onClick={() => pick(b)}
              onAnimationEnd={isRight ? missed : undefined}
              style={{
                left: `${b.lane * 25 + 1}%`,
                width: '23%',
                animation: `blastFall ${duration}s linear ${b.delay}s both`,
                ['--h' as string]: `${h}px`,
                visibility: hidden.includes(b.card.id) ? 'hidden' : 'visible',
              }}
              className="absolute top-0 grid min-h-[56px] place-items-center rounded-2xl border-2 border-brand2 bg-[#2a2d78] p-1.5 text-center text-[16px] font-semibold leading-tight shadow-lg active:scale-95"
            >
              {b.card.term}
            </button>
          );
        })}
      </div>
      <style>{`@keyframes blastFall{from{transform:translateY(-70px)}to{transform:translateY(calc(var(--h) - 56px))}}`}</style>
    </section>
  );
}
