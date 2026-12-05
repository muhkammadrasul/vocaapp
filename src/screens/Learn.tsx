import { useEffect, useMemo, useRef, useState } from 'react';
import { getState, recordLearn, say, setPrefs, useStore, recordStudy } from '../lib/store';
import { back, toSet } from '../lib/router';
import { useT } from '../lib/i18n';
import { useStudySet } from '../lib/hooks';
import { sfx } from '../lib/sound';
import { answerOf, canSpeak, Dir, isAnswerCorrect, mcOptions, promptOf } from '../lib/study';
import { isMastered, LearnType, MASTERY, nextQueue, pickRound, typeBag } from '../lib/learn';
import type { Card } from '../types';
import { Bar, Empty, Icon, PageHeader, Ring, Sheet, SwitchRow } from '../components/ui';

// har 10 savolda 7 tasi variant tanlash, 3 tasi yozish; yo'nalish tasodifiy
let bag: LearnType[] = [];
function drawQuestion(): { type: LearnType; dir: Dir } {
  if (!bag.length) bag = typeBag();
  return { type: bag.pop()!, dir: Math.random() < 0.5 ? 'td' : 'dt' };
}

export default function Learn({ id }: { id: string }) {
  const t = useT();
  const set = useStudySet(id);
  useEffect(() => recordStudy(id), [id]);
  const prefs = useStore((s) => s.prefs);
  const progress = useStore((s) => s.progress);
  const [run, setRun] = useState(0);
  const [practice, setPractice] = useState(false);
  const [panel, setPanel] = useState(false);

  // Davra bir marta tuziladi: 10 tagacha so'z, har biri o'zlashtirilguncha so'raladi
  const session = useMemo(() => {
    const s = getState();
    // yig'ma to'plamda (qiyin so'zlar) hammasi so'raladi
    return set ? pickRound(set.cards, s.progress, { random: s.prefs.learnShuffle, practice }) : [];
  }, [id, run, practice]);

  const [queue, setQueue] = useState<string[]>(session);
  const [turn, setTurn] = useState(0);
  const [stats, setStats] = useState({ right: 0, wrong: 0 });
  const [ans, setAns] = useState<null | { ok: boolean; picked?: string; streak: number }>(null);
  const [typed, setTyped] = useState('');
  const [hint, setHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [question, setQuestion] = useState(drawQuestion);

  useEffect(() => {
    setQueue(session);
    setTurn((n) => n + 1);
    setQuestion(drawQuestion());
    setStats({ right: 0, wrong: 0 });
    setAns(null);
    setTyped('');
    setHint(false);
    return () => clearTimeout(timer.current);
  }, [session]);

  const card = set?.cards.find((c) => c.id === queue[0]);

  const type: LearnType = set && set.cards.length >= 2 ? question.type : 'wr';
  const { dir } = question;
  const useMc = type === 'mc';
  const options = useMemo<Card[]>(() => (set && card && useMc ? mcOptions(set, card, 4, dir) : []), [card?.id, turn, useMc]);

  function answer(ok: boolean, picked?: string) {
    if (!card || ans) return;
    const streak = recordLearn(card.id, ok);
    sfx(ok ? 'good' : 'bad');
    setStats((s) => (ok ? { ...s, right: s.right + 1 } : { ...s, wrong: s.wrong + 1 }));
    setAns({ ok, picked, streak });
    if (ok) timer.current = setTimeout(() => next(true, streak), 850);
  }

  function next(ok: boolean, streak: number) {
    setAns(null);
    setTyped('');
    setHint(false);
    setQueue((q) => nextQueue(q, ok, streak, getState().prefs.learnRetry));
    setTurn((n) => n + 1);
    setQuestion(drawQuestion());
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

  const total = set.cards.length;
  const masteredAll = set.cards.filter((c) => isMastered(progress[c.id])).length;

  if (queue.length === 0) {
    const asked = stats.right + stats.wrong;
    const p = asked ? Math.round((stats.right / asked) * 100) : 100;
    const more = pickRound(set.cards, progress, { random: false }).length > 0;
    const start = (again: boolean) => {
      setPractice(again);
      setRun((r) => r + 1);
    };
    return (
      <section className="px-5 pb-10 pt-8 text-center">
        <div className="mx-auto my-3 w-fit">
          <Ring p={p} size={170} sw={14} color="#7a88ff">
            <span className="text-[42px] font-extrabold">{p}%</span>
          </Ring>
        </div>
        <h1 className="mb-1.5 mt-4 text-[30px] font-extrabold">{masteredAll === total ? t("You've mastered all words!") : t('Round complete!')}</h1>
        {asked > 0 && <p className="text-[18px] text-mute">{t('{a} correct · {b} wrong', { a: stats.right, b: stats.wrong })}</p>}
        <p className="mb-7 text-[18px] text-mute">{t('Mastered {a} of {b} words in this set', { a: masteredAll, b: total })}</p>
        <div className="flex flex-col gap-3">
          <button className="btn" onClick={() => start(!more)}>
            {more ? t('Next round') : t('Practise anyway')}
          </button>
          <button className="btn-sec" onClick={() => toSet(id)}>
            {t('Back to set')}
          </button>
        </div>
      </section>
    );
  }

  if (!card) return null;

  // davra ichidagi har so'zning o'zlashtirish darajasi
  const levels = session.map((cid) => (queue.includes(cid) ? Math.min(progress[cid]?.streak ?? 0, MASTERY - 1) / MASTERY : 1));
  const roundPct = (levels.reduce((a, b) => a + b, 0) / Math.max(1, session.length)) * 100;
  const roundDone = session.filter((cid) => !queue.includes(cid) && isMastered(progress[cid])).length;
  const audio = canSpeak(set.termLang) && prefs.learnAudio;
  const label = useMc
    ? dir === 'td'
      ? t('Choose the matching definition')
      : t('Choose the matching term')
    : dir === 'td'
      ? t('Type the definition')
      : t('Type the term');
  const right = answerOf(card, dir);

  return (
    <section className="pb-16">
      <header className="flex items-center justify-between px-3.5 pb-2 pt-3.5">
        <button className="ib" aria-label={t('Close')} onClick={() => toSet(id)}>
          <Icon n="x" s={28} />
        </button>
        <button className="ib" aria-label={t('Settings')} onClick={() => setPanel(true)}>
          <Icon n="gear" s={26} />
        </button>
      </header>
      {prefs.learnProgress && (
        <div className="flex items-center gap-2 px-4 pt-1">
          <span className="grid h-9 min-w-9 place-items-center rounded-full bg-ok px-1 text-[15px] font-bold">{roundDone}</span>
          {[0, 1, 2, 3].map((k) => (
            <span key={k} className="h-3 flex-1 overflow-hidden rounded-full bg-[#586283]" aria-hidden="true">
              <i className="block h-full bg-okl transition-all" style={{ width: `${Math.max(0, Math.min(1, roundPct / 25 - k)) * 100}%` }} />
            </span>
          ))}
          <span className="grid h-9 min-w-9 place-items-center rounded-full bg-[#586283] px-1 text-[15px] font-bold">{session.length}</span>
          <p className="sr-only">{t('Mastered {a} of {b} in this round', { a: roundDone, b: session.length })}</p>
        </div>
      )}
      <div className="px-5 pt-4">
        <div className="pt-3">
          <div className="mb-1 flex min-h-9 items-center justify-end gap-3">
            {audio && (
              <button type="button" className="ib !h-9 !w-9" aria-label={t('Listen')} onClick={() => say(card.term, set.termLang)}>
                <Icon n="spk" s={22} />
              </button>
            )}
          </div>
          {card.image && <img src={card.image} alt="" className="mb-3 max-h-36 rounded-2xl" />}
          <h2 className="mb-10 text-[26px] font-medium leading-snug">{promptOf(card, dir)}</h2>
          <small className="mb-3 block text-[17px] font-bold text-[#d7dcf5]">{label}</small>

          {useMc ? (
            <div className="flex flex-col gap-2.5">
              {options.map((o, k) => {
                const isRight = o.id === card.id;
                const cls = ans ? (isRight ? 'good' : ans.picked === o.id ? 'bad' : '') : '';
                return (
                  <button key={o.id} disabled={!!ans} className={`opt ${cls}`} onClick={() => answer(isRight, o.id)}>
                    {answerOf(o, dir)}
                  </button>
                );
              })}
              {!ans && (
                <button type="button" className="self-end pt-3 text-[17px] font-bold text-brand2" onClick={() => answer(false)}>
                  {t("Don't know")}?
                </button>
              )}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!ans) answer(isAnswerCorrect(typed, right));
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
                <>
                  <div className="mt-2 text-right text-[15px]">
                    {hint ? (
                      <span className="text-mute">{t('Starts with “{a}”', { a: [...right][0] ?? '' })}</span>
                    ) : (
                      <button type="button" className="font-semibold text-brand2" onClick={() => setHint(true)}>
                        {t('Show first letter')}
                      </button>
                    )}
                  </div>
                  <div className="mt-3 flex gap-3">
                    <button type="button" className="btn-sec !py-3" onClick={() => answer(false)}>
                      {t("Don't know")}
                    </button>
                    <button type="submit" className="btn !py-3" disabled={!typed.trim()}>
                      {t('Check')}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {ans?.ok && (
            <p className="mt-4 text-[16px] font-semibold text-okl" role="status">
              {ans.streak >= MASTERY ? t('Mastered!') : t('Correct! {a} of {b}', { a: ans.streak, b: MASTERY })}
            </p>
          )}
          {ans && !ans.ok && (
            <div className="mt-4 rounded-2xl bg-[#0c3d2f] p-4" role="alert">
              <div className="text-[14px] text-okl">{t('Correct answer')}</div>
              <div className="text-[20px] font-semibold">{right}</div>
            </div>
          )}
        </div>
        {ans && !ans.ok && (
          <button className="btn mt-4" autoFocus onClick={() => next(false, 0)}>
            {t('Continue')}
          </button>
        )}
      </div>

      {panel && (
        <Sheet title={t('Options')} onClose={() => setPanel(false)}>
          <SwitchRow label={t('Shuffle')} on={prefs.learnShuffle} onChange={(v) => setPrefs({ learnShuffle: v })} />
          {canSpeak(set.termLang) && <SwitchRow label={t('Audio support')} on={prefs.learnAudio} onChange={(v) => setPrefs({ learnAudio: v })} />}
          <SwitchRow label={t('Show progress')} on={prefs.learnProgress} onChange={(v) => setPrefs({ learnProgress: v })} />
          <SwitchRow label={t('Ask missed words again')} on={prefs.learnRetry} onChange={(v) => setPrefs({ learnRetry: v })} />
        </Sheet>
      )}
    </section>
  );
}
