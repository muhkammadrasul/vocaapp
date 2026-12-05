import { useEffect, useRef, useState } from 'react';
import { recordAnswer, saveTest, recordStudy } from '../lib/store';
import { back, toSet } from '../lib/router';
import { useT } from '../lib/i18n';
import { useStudySet } from '../lib/hooks';
import { sfx } from '../lib/sound';
import { answerOf, blankSentence, buildTest, BuiltTest, isAnswerCorrect, maskWord, norm, POINTS, promptOf, TestConfig, TQ } from '../lib/study';
import { Empty, PageHeader, Ring, SwitchRow, toast } from '../components/ui';

type Answers = Record<string, string | boolean>;
interface Result {
  score: number;
  total: number;
  right: number;
  wrong: number;
  ms: number;
  timedOut: boolean;
  wrongIds: string[];
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const pill = (on: boolean) => `rounded-full px-5 py-3 text-[17px] font-semibold ${on ? 'bg-brand' : 'bg-s2'}`;

export default function Test({ id }: { id: string }) {
  const t = useT();
  const set = useStudySet(id);
  useEffect(() => recordStudy(id), [id]);
  const [phase, setPhase] = useState<'setup' | 'test' | 'done'>('setup');
  const [cfg, setCfg] = useState<TestConfig>({ count: 10, mc: true, tf: true, wr: true, fb: true, match: true, dir: 'both', minutes: 0 });
  const [built, setBuilt] = useState<BuiltTest | null>(null);
  const [ans, setAns] = useState<Answers>({});
  const [mAns, setMAns] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [left, setLeft] = useState(0);
  const startedAt = useRef(0);
  const submitted = useRef(false);
  const submitRef = useRef<(timedOut: boolean) => void>(() => {});

  useEffect(() => {
    if (phase !== 'test' || !cfg.minutes) return;
    const tick = () => {
      const rest = startedAt.current + cfg.minutes * 60_000 - Date.now();
      setLeft(rest);
      if (rest <= 0) submitRef.current(true);
    };
    tick();
    const iv = setInterval(tick, 250);
    return () => clearInterval(iv);
  }, [phase, cfg.minutes]);

  if (!set) return <Empty title={t('Set not found')} />;
  const n = set.cards.length;
  if (n === 0)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t('No cards to study')} />
      </>
    );

  const cardOf = (cid: string) => set.cards.find((c) => c.id === cid)!;
  const counts = [5, 10, 20, n].filter((v, i, a) => v <= n && a.indexOf(v) === i).sort((a, b) => a - b);
  const count = Math.min(cfg.count, n);

  const start = (onlyIds?: string[]) => {
    if (!cfg.mc && !cfg.tf && !cfg.wr && !cfg.fb && !cfg.match) return toast(t('Pick at least one question type'));
    setBuilt(buildTest(set, onlyIds ? { ...cfg, count: onlyIds.length } : cfg, onlyIds));
    setAns({});
    setMAns({});
    setResult(null);
    startedAt.current = Date.now();
    submitted.current = false;
    setLeft(cfg.minutes * 60_000);
    setPhase('test');
    window.scrollTo(0, 0);
  };

  const grade = (q: TQ): boolean => {
    const a = ans[q.id];
    const c = cardOf(q.cardId);
    if (q.kind === 'mc') return a === q.cardId;
    if (q.kind === 'tf') return a === q.truth;
    return isAnswerCorrect(String(a ?? ''), q.kind === 'fb' ? c.term : answerOf(c, q.dir));
  };
  const matched = (mid: string) => {
    const picked = mAns[mid];
    return !!picked && !!built && norm(answerOf(cardOf(picked), built.matchDir)) === norm(answerOf(cardOf(mid), built.matchDir));
  };

  const submit = (timedOut: boolean) => {
    if (!built || submitted.current) return;
    submitted.current = true;
    const items = [
      ...built.qs.map((q) => ({ cardId: q.cardId, ok: grade(q), points: POINTS[q.kind] })),
      ...built.matchIds.map((mid) => ({ cardId: mid, ok: matched(mid), points: POINTS.match })),
    ];
    items.forEach((x) => recordAnswer(x.cardId, x.ok));
    const score = items.reduce((s, x) => s + (x.ok ? x.points : 0), 0);
    const total = items.reduce((s, x) => s + x.points, 0);
    const right = items.filter((x) => x.ok).length;
    const spent = Date.now() - startedAt.current;
    saveTest(id, score, total, { right, wrong: items.length - right, ms: spent });
    setResult({
      score,
      total,
      right,
      wrong: items.length - right,
      ms: cfg.minutes ? Math.min(spent, cfg.minutes * 60_000) : spent,
      timedOut,
      wrongIds: items.filter((x) => !x.ok).map((x) => x.cardId),
    });
    setPhase('done');
    // 60% va undan yuqori natijada tantanali ovoz
    sfx(total && score / total >= 0.6 ? 'win' : 'bad');
    window.scrollTo(0, 0);
  };
  submitRef.current = submit;

  // ---------- setup ----------
  if (phase === 'setup') {
    const types: ['mc' | 'tf' | 'wr' | 'fb' | 'match', string][] = [
      ['mc', t('Multiple choice')],
      ['tf', t('True / False')],
      ['wr', t('Written')],
      ['fb', t('Fill in the blank')],
      ['match', t('Matching')],
    ];
    const heading = 'mb-3 text-[18px] font-semibold text-mute';
    return (
      <section className="pb-12">
        <PageHeader title={t('Test')} onBack={() => toSet(id)} />
        <div className="space-y-6 px-5 pt-3">
          <h2 className="text-[28px] font-bold leading-tight">{set.title}</h2>
          <div>
            <h3 className={heading}>{t('Questions')}</h3>
            <div className="flex flex-wrap items-center gap-2.5">
              {counts.map((c) => (
                <button key={c} onClick={() => setCfg((f) => ({ ...f, count: c }))} aria-pressed={count === c} className={`rounded-full px-6 py-3 text-[18px] font-semibold ${count === c ? 'bg-brand' : 'bg-s2'}`}>
                  {c === n && !([5, 10, 20] as number[]).includes(c) ? t('All ({n})', { n: c }) : c}
                </button>
              ))}
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={n}
                className="inp !w-[110px] !rounded-full !py-2.5 text-center"
                aria-label={t('Custom number of questions')}
                placeholder={t('Custom')}
                value={counts.includes(count) ? '' : count}
                onChange={(e) => {
                  const v = Math.floor(Number(e.target.value));
                  if (v >= 1) setCfg((f) => ({ ...f, count: Math.min(v, n) }));
                }}
              />
            </div>
          </div>
          <div>
            <h3 className={heading}>{t('Question types')}</h3>
            <div className="space-y-2.5">
              {types.map(([k, label]) => (
                <SwitchRow key={k} label={label} on={cfg[k]} onChange={(v) => setCfg((f) => ({ ...f, [k]: v }))} cls="rounded-2xl bg-s1 px-5 py-4" />
              ))}
            </div>
          </div>
          <div>
            <h3 className={heading}>{t('Direction')}</h3>
            <div className="flex flex-wrap gap-2.5">
              {(
                [
                  ['td', t('Term → Definition')],
                  ['dt', t('Definition → Term')],
                  ['both', t('Both')],
                ] as const
              ).map(([v, label]) => (
                <button key={v} aria-pressed={cfg.dir === v} onClick={() => setCfg((f) => ({ ...f, dir: v }))} className={pill(cfg.dir === v)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3 className={heading}>{t('Time limit')}</h3>
            <div className="flex flex-wrap gap-2.5">
              {[0, 5, 10, 20].map((m) => (
                <button key={m} aria-pressed={cfg.minutes === m} onClick={() => setCfg((f) => ({ ...f, minutes: m }))} className={pill(cfg.minutes === m)}>
                  {m ? t('{n} min', { n: m }) : t('No limit')}
                </button>
              ))}
            </div>
          </div>
          <button className="btn" onClick={() => start()}>
            {t('Start test')}
          </button>
        </div>
      </section>
    );
  }

  if (!built) return null;
  const done = phase === 'done';
  const optClass = (cond: { picked: boolean; right: boolean }) => (done ? (cond.right ? 'good' : cond.picked ? 'bad' : '') : cond.picked ? 'sel' : '');
  const kindLabel = { mc: t('Multiple choice'), tf: t('True / False'), wr: t('Written'), fb: t('Fill in the blank') };
  const pct = result ? Math.round((result.score / Math.max(1, result.total)) * 100) : 0;
  const all = built.qs.length + built.matchIds.length; // moslash juftlari ham savol hisoblanadi
  const pts = (n: number) => (n === 1 ? t('1 pt') : t('{n} pts', { n }));

  return (
    <section className="pb-16">
      <PageHeader
        title={done && result ? t('Score: {a} / {b}', { a: result.score, b: result.total }) : t('Test')}
        onBack={() => toSet(id)}
        right={
          !done && cfg.minutes ? (
            <span className={`pr-2 text-[18px] font-bold tabular-nums ${left < 30_000 ? 'text-bad' : 'text-gold'}`} role="timer">
              {clock(left)}
            </span>
          ) : undefined
        }
      />
      {done && result && (
        <div className="px-5 pb-4 pt-2 text-center">
          <div className="mx-auto w-fit">
            <Ring p={pct} size={130} sw={12} color={pct >= 50 ? '#2ed39b' : '#ff8a3d'}>
              <span className="text-[32px] font-extrabold">{pct}%</span>
            </Ring>
          </div>
          {result.timedOut && <p className="mt-3 text-[18px] font-semibold text-warn">{t('Time is up')}</p>}
          <p className="mt-3 text-[17px] text-mute">{t('{a} correct · {b} wrong', { a: result.right, b: result.wrong })}</p>
          <p className="text-[17px] text-mute">{t('Time spent: {a}', { a: clock(result.ms) })}</p>
        </div>
      )}
      <div className="space-y-4 px-5 pt-2">
        {built.qs.map((q, k) => {
          const c = cardOf(q.cardId);
          const ok = done && grade(q);
          const sentence = q.kind === 'fb' ? blankSentence(c.example, c.term) : null;
          const correct = q.kind === 'fb' ? c.term : answerOf(c, q.dir);
          return (
            <div key={q.id} className="rounded-[26px] bg-s2 p-5" aria-label={`${t('Question')} ${k + 1}`} data-kind={q.kind}>
              <small className="mb-2 flex justify-between text-[15px] text-mute">
                <span>{kindLabel[q.kind]} · {pts(POINTS[q.kind])}</span>
                <span>{k + 1} / {all}</span>
              </small>
              {q.kind === 'tf' ? (
                <h2 className="mb-5 text-[26px] font-semibold leading-snug">
                  {promptOf(c, q.dir)} <span className="font-light text-mute">=</span> <span className="font-light">{answerOf(cardOf(q.shownId!), q.dir)}</span>
                </h2>
              ) : q.kind === 'fb' ? (
                <div className="mb-5">
                  <h2 className="text-[24px] font-semibold leading-snug">{sentence ?? c.def}</h2>
                  <p className="mt-2 text-[17px] text-mute">{sentence ? c.def : <span className="font-mono tracking-wide">{maskWord(c.term)}</span>}</p>
                </div>
              ) : (
                <h2 className="mb-5 text-[28px] font-semibold leading-snug">
                  {c.image && <img src={c.image} alt="" className="mb-2 max-h-28 rounded-xl" />}
                  {promptOf(c, q.dir)}
                </h2>
              )}
              {q.kind === 'mc' && (
                <div className="flex flex-col gap-2.5">
                  {q.options!.map((oid) => (
                    <button key={oid} disabled={done} className={`opt ${optClass({ picked: ans[q.id] === oid, right: oid === q.cardId })}`} onClick={() => setAns((a) => ({ ...a, [q.id]: oid }))}>
                      {answerOf(cardOf(oid), q.dir)}
                    </button>
                  ))}
                </div>
              )}
              {q.kind === 'tf' && (
                <div className="flex gap-2.5">
                  {[true, false].map((v) => (
                    <button key={String(v)} disabled={done} className={`opt text-center ${optClass({ picked: ans[q.id] === v, right: v === q.truth })}`} onClick={() => setAns((a) => ({ ...a, [q.id]: v }))}>
                      {v ? t('True') : t('False')}
                    </button>
                  ))}
                </div>
              )}
              {(q.kind === 'wr' || q.kind === 'fb') && (
                <>
                  <input
                    className={`inp ${done ? (ok ? '!border-ok' : '!border-bad') : ''}`}
                    disabled={done}
                    value={String(ans[q.id] ?? '')}
                    onChange={(e) => setAns((a) => ({ ...a, [q.id]: e.target.value }))}
                    placeholder={q.kind === 'fb' ? t('Type the missing word') : q.dir === 'td' ? t('Type the definition') : t('Type the term')}
                    aria-label={t('Your answer')}
                    autoComplete="off"
                    autoCapitalize="off"
                  />
                  {done && !ok && <p className="mt-2.5 text-[17px] text-okl">{t('Correct answer')}: {correct}</p>}
                </>
              )}
            </div>
          );
        })}

        {built.matchIds.length > 0 && (
          <div className="rounded-[26px] bg-s2 p-5" data-kind="match">
            <small className="mb-3 flex justify-between text-[15px] text-mute">
              <span>{t('Matching')} · {pts(POINTS.match)}</span>
              <span>{built.qs.length + 1}–{all} / {all}</span>
            </small>
            <div className="space-y-3">
              {built.matchIds.map((mid) => {
                const picked = mAns[mid] ?? '';
                const ok = done && matched(mid);
                return (
                  <div key={mid}>
                    <div className="mb-1.5 text-[20px] font-semibold">{promptOf(cardOf(mid), built.matchDir)}</div>
                    <select
                      disabled={done}
                      value={picked}
                      onChange={(e) => setMAns((m) => ({ ...m, [mid]: e.target.value }))}
                      aria-label={promptOf(cardOf(mid), built.matchDir)}
                      className={`inp !py-3 ${done ? (ok ? '!border-ok' : '!border-bad') : ''}`}
                    >
                      <option value="">—</option>
                      {built.matchOrder.map((d) => (
                        <option key={d} value={d}>
                          {answerOf(cardOf(d), built.matchDir)}
                        </option>
                      ))}
                    </select>
                    {done && !ok && <p className="mt-1 text-[15px] text-okl">{t('Correct answer')}: {answerOf(cardOf(mid), built.matchDir)}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {done && result ? (
          <div className="flex flex-col gap-3 pt-2">
            <button className="btn" onClick={() => start()}>
              {t('Retake test')}
            </button>
            {result.wrongIds.length > 0 && (
              <button className="btn-sec" onClick={() => start(result.wrongIds)}>
                {t('Retake mistakes only ({n})', { n: result.wrongIds.length })}
              </button>
            )}
            <button className="btn-sec" onClick={() => { setPhase('setup'); setResult(null); window.scrollTo(0, 0); }}>
              {t('New test')}
            </button>
            <button className="btn-sec" onClick={() => toSet(id)}>
              {t('Back to set')}
            </button>
          </div>
        ) : (
          <button className="btn" onClick={() => submit(false)}>
            {t('Submit test')}
          </button>
        )}
      </div>
    </section>
  );
}
