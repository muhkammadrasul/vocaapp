import { useEffect, useMemo, useRef, useState } from 'react';
import { getState, recordAnswer } from '../lib/store';
import { back, nav, toSet } from '../lib/router';
import { useT } from '../lib/i18n';
import { useSet } from '../lib/hooks';
import { isAnswerCorrect, isDue, mcOptions, shuffle } from '../lib/study';
import type { Card } from '../types';
import { Bar, Empty, PageHeader, Ring } from '../components/ui';

const SESSION = 15;

export default function Learn({ id }: { id: string }) {
  const t = useT();
  const set = useSet(id);
  const [run, setRun] = useState(0);
  const [practiceAll, setPracticeAll] = useState(false);

  // Build the session once per run: due cards first (lowest Leitner box first).
  const session = useMemo(() => {
    const s = getState().sets.find((x) => x.id === id);
    if (!s) return { ids: [] as string[], caughtUp: false };
    const prog = getState().progress;
    const due = s.cards.filter((c) => isDue(prog[c.id]));
    const pool = practiceAll || due.length === 0 ? s.cards : due;
    const ids = shuffle(pool)
      .sort((a, b) => (prog[a.id]?.box ?? 0) - (prog[b.id]?.box ?? 0))
      .slice(0, SESSION)
      .map((c) => c.id);
    return { ids, caughtUp: due.length === 0 };
  }, [id, run, practiceAll]);
  const total = session.ids.length;

  const [queue, setQueue] = useState<string[]>(session.ids);
  const [done, setDone] = useState(0);
  const [first, setFirst] = useState(0);
  const tried = useRef<Set<string>>(new Set());
  const [ans, setAns] = useState<null | { ok: boolean; picked?: string }>(null);
  const [typed, setTyped] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    setQueue(session.ids);
    setDone(0);
    setFirst(0);
    setAns(null);
    setTyped('');
    tried.current = new Set();
    return () => clearTimeout(timer.current);
  }, [session]);

  const card = set?.cards.find((c) => c.id === queue[0]);
  const box = card ? getState().progress[card.id]?.box ?? 0 : 0;
  const useMc = !!set && !!card && set.cards.length >= 2 && box <= 1;
  const options = useMemo<Card[]>(() => (set && card && useMc ? mcOptions(set, card) : []), [card?.id, queue.length, useMc]);

  function answer(ok: boolean, picked?: string) {
    if (!card || ans) return;
    if (!tried.current.has(card.id)) {
      recordAnswer(card.id, ok);
      if (ok) setFirst((f) => f + 1);
    }
    tried.current.add(card.id);
    setAns({ ok, picked });
    if (ok) {
      setDone((d) => d + 1);
      timer.current = setTimeout(() => next(true), 850);
    }
  }

  function next(correct: boolean) {
    setAns(null);
    setTyped('');
    setQueue((q) => {
      const [head, ...rest] = q;
      if (correct) return rest;
      const at = Math.min(3, rest.length); // wrong: see it again a few cards later
      return [...rest.slice(0, at), head, ...rest.slice(at)];
    });
  }

  // number keys pick options
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const n = Number(e.key);
    if (!ans && useMc && n >= 1 && n <= options.length) answer(options[n - 1].id === card?.id, options[n - 1].id);
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  if (!set) return <Empty title={t('Set not found')} />;
  if (set.cards.length === 0)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t('No cards to study')} />
      </>
    );

  if (queue.length === 0 && total > 0) {
    const p = Math.round((first / total) * 100);
    return (
      <section className="px-5 pb-10 pt-8 text-center">
        <div className="mx-auto my-3 w-fit">
          <Ring p={p} size={170} sw={14} color="#7a88ff">
            <span className="text-[42px] font-extrabold">{p}%</span>
          </Ring>
        </div>
        <h1 className="mb-1.5 mt-4 text-[30px] font-extrabold">{t('Round complete!')}</h1>
        <p className="mb-7 text-[18px] text-mute">{t('{a} of {b} correct on the first try', { a: first, b: total })}</p>
        <div className="flex flex-col gap-3">
          <button
            className="btn"
            onClick={() => {
              setPracticeAll(false);
              setRun((r) => r + 1);
            }}
          >
            {t('Next round')}
          </button>
          <button className="btn-sec" onClick={() => toSet(id)}>
            {t('Back to set')}
          </button>
        </div>
      </section>
    );
  }

  if (!card) return null;

  return (
    <section className="pb-16">
      <PageHeader title={t('Learn')} onBack={() => toSet(id)} />
      <Bar p={(done / Math.max(1, total)) * 100} />
      {session.caughtUp && !practiceAll && (
        <p className="mx-5 mt-4 rounded-2xl bg-s1 px-4 py-3 text-[15px] text-mute">{t('Nothing is due right now. Practising all cards.')}</p>
      )}
      <div className="px-5 pt-4">
        <div className="rounded-[26px] bg-s2 p-6">
          <small className="mb-2 block text-[15px] text-mute">{useMc ? t('Choose the matching definition') : t('Type the definition')}</small>
          {card.image && <img src={card.image} alt="" className="mb-3 max-h-36 rounded-2xl" />}
          <h2 className="mb-6 text-[32px] font-semibold leading-tight">{card.term}</h2>

          {useMc ? (
            <div className="flex flex-col gap-2.5">
              {options.map((o, k) => {
                const isRight = o.id === card.id;
                const cls = ans ? (isRight ? 'good' : ans.picked === o.id ? 'bad' : '') : '';
                return (
                  <button key={o.id} disabled={!!ans} className={`opt ${cls}`} onClick={() => answer(isRight, o.id)}>
                    <span className="mr-3 text-mute">{k + 1}</span>
                    {o.def}
                  </button>
                );
              })}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!ans) answer(isAnswerCorrect(typed, card.def));
              }}
            >
              <input
                autoFocus
                className={`inp ${ans ? (ans.ok ? '!border-ok' : '!border-bad') : ''}`}
                value={typed}
                disabled={!!ans}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={t('Your answer')}
                aria-label={t('Your answer')}
                autoComplete="off"
                autoCapitalize="off"
              />
              {!ans && (
                <div className="mt-3 flex gap-3">
                  <button type="button" className="btn-sec !py-3" onClick={() => answer(false)}>
                    {t("Don't know")}
                  </button>
                  <button type="submit" className="btn !py-3" disabled={!typed.trim()}>
                    {t('Check')}
                  </button>
                </div>
              )}
            </form>
          )}

          {ans && !ans.ok && (
            <div className="mt-4 rounded-2xl bg-[#0c3d2f] p-4" role="alert">
              <div className="text-[14px] text-okl">{t('Correct answer')}</div>
              <div className="text-[20px] font-semibold">{card.def}</div>
            </div>
          )}
        </div>
        {ans && !ans.ok && (
          <button className="btn mt-4" autoFocus onClick={() => next(false)}>
            {t('Continue')}
          </button>
        )}
      </div>
    </section>
  );
}
