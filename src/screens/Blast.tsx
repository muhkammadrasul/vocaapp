import { useEffect, useRef, useState } from 'react';
import { getState, recordStudy, saveBest } from '../lib/store';
import { back } from '../lib/router';
import { useT } from '../lib/i18n';
import { useSet } from '../lib/hooks';
import { answerOf, Dir, mcOptions, promptOf, shuffle } from '../lib/study';
import { sfx, startMusic, stopMusic } from '../lib/sound';
import type { Card } from '../types';
import { Empty, Icon, ModeIcon, PageHeader } from '../components/ui';

interface Round {
  card: Card;
  /** savol yo'nalishi tasodifiy: so'zdan ma'noga yoki aksincha */
  dir: Dir;
  seconds: number;
  bubbles: { card: Card; lane: number; delay: number }[];
}

/** Blast: savol tepada, javoblar tushib keladi. 3 ta jon, tezlik oshib boradi, jon tugaguncha davom etadi. */
export default function Blast({ id }: { id: string }) {
  const t = useT();
  const set = useSet(id);
  const [phase, setPhase] = useState<'intro' | 'play' | 'over'>('intro');
  const [paused, setPaused] = useState(false);
  const [music, setMusic] = useState(true);
  const [stats, setStats] = useState({ score: 0, wrong: 0, lives: 3 });
  const [round, setRound] = useState<Round | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const [rkey, setRkey] = useState(0);
  const [h, setH] = useState(420);
  const [seconds, setSeconds] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  const order = useRef<Card[]>([]);
  const pos = useRef(0);
  const best = useRef(getState().blastBest[id] ?? 0);
  const live = useRef({ score: 0, wrong: 0, lives: 3 });
  /** pauzasiz o'tgan vaqt, millisekund */
  const played = useRef(0);

  useEffect(() => {
    if (phase === 'play' && area.current) setH(area.current.clientHeight);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'play' || paused) return;
    let last = Date.now();
    const timer = setInterval(() => {
      played.current += Date.now() - last;
      last = Date.now();
    }, 250);
    return () => clearInterval(timer);
  }, [phase, paused]);

  useEffect(() => {
    if (phase !== 'play' || paused || !music) return;
    startMusic();
    return stopMusic;
  }, [phase, paused, music]);

  // boshqa oynaga o'tilsa o'yin to'xtab turadi
  useEffect(() => {
    const away = () => document.hidden && setPaused(true);
    document.addEventListener('visibilitychange', away);
    return () => document.removeEventListener('visibilitychange', away);
  }, []);

  const nextRound = () => {
    if (!set) return;
    if (pos.current >= order.current.length) {
      order.current = shuffle(set.cards);
      pos.current = 0;
    }
    const card = order.current[pos.current++];
    const dir: Dir = Math.random() < 0.5 ? 'td' : 'dt';
    const options = mcOptions(set, card, 4, dir);
    const lanes = shuffle([0, 1, 2, 3]).slice(0, options.length);
    setRound({
      card,
      dir,
      // vaqt va ball oshgani sari tezroq tushadi
      seconds: Math.max(4, 10 - live.current.score * 0.25 - played.current / 40000),
      bubbles: options.map((c, i) => ({ card: c, lane: lanes[i], delay: Math.random() * 1.1 })),
    });
    setHidden([]);
    setRkey((k) => k + 1);
  };

  const start = () => {
    if (!set) return;
    recordStudy(id);
    order.current = shuffle(set.cards);
    pos.current = 0;
    played.current = 0;
    live.current = { score: 0, wrong: 0, lives: 3 };
    setStats({ ...live.current });
    setPaused(false);
    setPhase('play');
    nextRound();
  };

  /** true: jon tugadi */
  const lose = () => {
    live.current.wrong += 1;
    live.current.lives -= 1;
    setStats({ ...live.current });
    if (live.current.lives > 0) {
      sfx('bad');
      return false;
    }
    const { score } = live.current;
    sfx(score > best.current ? 'win' : 'bad');
    best.current = Math.max(best.current, score);
    saveBest('blast', id, score);
    setSeconds(Math.round(played.current / 1000));
    setPhase('over');
    return true;
  };

  const pick = (b: Round['bubbles'][number]) => {
    if (!round || paused || hidden.includes(b.card.id)) return;
    if (b.card.id === round.card.id) {
      sfx('good');
      live.current.score += 1;
      setStats({ ...live.current });
      nextRound();
    } else {
      setHidden((x) => [...x, b.card.id]);
      lose();
    }
  };

  const missed = () => {
    if (!lose()) nextRound();
  };

  if (!set) return <Empty title={t('Set not found')} />;
  if (set.cards.length < 4)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t('Blast needs at least 4 cards')} />
      </>
    );

  if (phase !== 'play')
    return (
      <section className="pb-12">
        <PageHeader title="Blast" onBack={() => back()} />
        <div className="px-6 pt-8 text-center">
          <div className="mb-5 flex justify-center">
            <ModeIcon n="blast" size={96} />
          </div>
          {phase === 'over' ? (
            <>
              <h1 className="mb-3 text-[34px] font-extrabold">{t('Game over')}</h1>
              <p className="mb-1 text-[22px]">{t('Score: {n}', { n: stats.score })}</p>
              <p className="text-[17px] text-mute">{t('Correct: {n}', { n: stats.score })}</p>
              <p className="text-[17px] text-mute">{t('Wrong: {n}', { n: stats.wrong })}</p>
              <p className="text-[17px] text-mute">{t('Time survived: {n} s', { n: seconds })}</p>
              <p className="mb-8 mt-2 text-[17px] font-bold">{t('Best: {n}', { n: best.current })}</p>
            </>
          ) : (
            <>
              <h1 className="mb-2.5 text-[34px] font-bold">Blast</h1>
              <p className="mb-2 text-[19px] leading-snug text-mute">{t('A question appears at the top. Tap the right answer before it hits the ground. 3 lives!')}</p>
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
      <PageHeader
        title="Blast"
        onBack={() => back()}
        right={
          <div className="flex">
            <button className="ib" aria-label={t('Music')} aria-pressed={music} onClick={() => setMusic((v) => !v)}>
              <Icon n={music ? 'spk' : 'spkOff'} s={24} />
            </button>
            <button className="ib" aria-label={paused ? t('Resume') : t('Pause')} onClick={() => setPaused((v) => !v)}>
              <Icon n={paused ? 'play' : 'pause'} s={24} />
            </button>
            <button className="ib" aria-label={t('Restart')} onClick={start}>
              <Icon n="restart" s={24} />
            </button>
          </div>
        }
      />
      <div className="flex items-center justify-between px-5 pb-2">
        <div className="flex gap-1.5 text-warn" role="img" aria-label={t('Lives: {n}', { n: stats.lives })}>
          {[0, 1, 2].map((i) => (
            <Icon key={i} n="heart" s={26} cls={i < stats.lives ? '' : 'opacity-25'} />
          ))}
        </div>
        <div className="text-[26px] font-extrabold tabular-nums">{stats.score}</div>
      </div>
      {round && (
        <div className="mx-4 mb-2 rounded-2xl bg-s2 px-5 py-3.5 text-center text-[24px] font-semibold" aria-live="polite">
          {promptOf(round.card, round.dir)}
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
                animation: `blastFall ${round.seconds}s linear ${b.delay}s both ${paused ? 'paused' : 'running'}`,
                ['--h' as string]: `${h}px`,
                visibility: hidden.includes(b.card.id) ? 'hidden' : 'visible',
              }}
              className="absolute top-0 grid min-h-[56px] place-items-center break-words rounded-2xl border-2 border-brand2 bg-[#2a2d78] p-1.5 text-center text-[16px] font-semibold leading-tight shadow-lg active:scale-95"
            >
              {answerOf(b.card, round.dir)}
            </button>
          );
        })}
        {paused && (
          <div className="absolute inset-0 grid place-content-center gap-3 bg-bg/90 text-center">
            <b className="text-[28px]">{t('Paused')}</b>
            <button className="btn-sm" onClick={() => setPaused(false)}>
              {t('Resume')}
            </button>
          </div>
        )}
      </div>
      <style>{`@keyframes blastFall{from{transform:translateY(-70px)}to{transform:translateY(calc(var(--h) - 56px))}}`}</style>
    </section>
  );
}
