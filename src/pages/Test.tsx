import { useState } from 'react';
import { recordAnswer, saveTest } from '../lib/store';
import { back, nav, toSet } from '../lib/router';
import { useT } from '../lib/i18n';
import { useSet } from '../lib/hooks';
import { buildTest, BuiltTest, isAnswerCorrect, TestConfig, TQ } from '../lib/study';
import type { StudySet } from '../types';
import { Empty, PageHeader, Ring, toast } from '../components/ui';

type Answers = Record<string, string | boolean>;

export default function Test({ id }: { id: string }) {
  const t = useT();
  const set = useSet(id);
  const [phase, setPhase] = useState<'setup' | 'test' | 'done'>('setup');
  const [cfg, setCfg] = useState<TestConfig>({ count: 10, mc: true, tf: true, wr: true, match: true });
  const [built, setBuilt] = useState<BuiltTest | null>(null);
  const [ans, setAns] = useState<Answers>({});
  const [mAns, setMAns] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ score: number; total: number } | null>(null);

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

  const start = () => {
    if (!cfg.mc && !cfg.tf && !cfg.wr && !cfg.match) return toast(t('Pick at least one question type'));
    setBuilt(buildTest(set, cfg));
    setAns({});
    setMAns({});
    setPhase('test');
    window.scrollTo(0, 0);
  };

  const grade = (q: TQ): boolean => {
    const a = ans[q.id];
    if (q.kind === 'mc') return a === q.cardId;
    if (q.kind === 'tf') return a === q.truth;
    return isAnswerCorrect(String(a ?? ''), cardOf(q.cardId).def);
  };

  const submit = () => {
    if (!built) return;
    let score = 0;
    for (const q of built.qs) {
      const ok = grade(q);
      if (ok) score++;
      recordAnswer(q.cardId, ok);
    }
    for (const mid of built.matchIds) {
      const ok = mAns[mid] === mid;
      if (ok) score++;
      recordAnswer(mid, ok);
    }
    const total = built.qs.length + built.matchIds.length;
    saveTest(id, score, total);
    setResult({ score, total });
    setPhase('done');
    window.scrollTo(0, 0);
  };

  // ---------- setup ----------
  if (phase === 'setup') {
    const types: [keyof TestConfig, string][] = [
      ['mc', t('Multiple choice')],
      ['tf', t('True / False')],
      ['wr', t('Written')],
      ['match', t('Matching')],
    ];
    return (
      <section className="pb-12">
        <PageHeader title={t('Test')} onBack={() => toSet(id)} />
        <div className="space-y-6 px-5 pt-3">
          <h2 className="text-[28px] font-bold leading-tight">{set.title}</h2>
          <div>
            <h3 className="mb-3 text-[18px] font-semibold text-mute">{t('Questions')}</h3>
            <div className="flex flex-wrap gap-2.5">
              {counts.map((c) => (
                <button key={c} onClick={() => setCfg((f) => ({ ...f, count: c }))} aria-pressed={cfg.count === c} className={`rounded-full px-6 py-3 text-[18px] font-semibold ${cfg.count === c ? 'bg-brand' : 'bg-s2'}`}>
                  {c === n && !([5, 10, 20] as number[]).includes(c) ? t('All ({n})', { n: c }) : c}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3 className="mb-3 text-[18px] font-semibold text-mute">{t('Question types')}</h3>
            <div className="space-y-2.5">
              {types.map(([k, label]) => (
                <button key={k} role="switch" aria-checked={cfg[k] as boolean} onClick={() => setCfg((f) => ({ ...f, [k]: !f[k] }))} className="flex w-full items-center justify-between rounded-2xl bg-s1 px-5 py-4 text-left text-[19px]">
                  {label}
                  <span className={`relative h-8 w-14 rounded-full transition ${cfg[k] ? 'bg-ok' : 'bg-s3'}`}>
                    <i className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${cfg[k] ? 'left-7' : 'left-1'}`} />
                  </span>
                </button>
              ))}
            </div>
          </div>
          <button className="btn" onClick={start}>
            {t('Start test')}
          </button>
        </div>
      </section>
    );
  }

  if (!built) return null;
  const done = phase === 'done';

  const optClass = (cond: { picked: boolean; right: boolean }) => (done ? (cond.right ? 'good' : cond.picked ? 'bad' : '') : cond.picked ? 'sel' : '');

  return (
    <section className="pb-16">
      <PageHeader title={done && result ? t('Score: {a} / {b}', { a: result.score, b: result.total }) : t('Test')} onBack={() => toSet(id)} />
      {done && result && (
        <div className="px-5 pb-4 pt-2 text-center">
          <div className="mx-auto w-fit">
            <Ring p={(result.score / Math.max(1, result.total)) * 100} size={130} sw={12} color={result.score / result.total >= 0.5 ? '#2ed39b' : '#ff8a3d'}>
              <span className="text-[32px] font-extrabold">{Math.round((result.score / Math.max(1, result.total)) * 100)}%</span>
            </Ring>
          </div>
        </div>
      )}
      <div className="space-y-4 px-5 pt-2">
        {built.qs.map((q, k) => {
          const c = cardOf(q.cardId);
          const ok = done && grade(q);
          return (
            <div key={q.id} className="rounded-[26px] bg-s2 p-5" aria-label={`${t('Question')} ${k + 1}`}>
              <small className="mb-2 flex justify-between text-[15px] text-mute">
                <span>{q.kind === 'mc' ? t('Multiple choice') : q.kind === 'tf' ? t('True / False') : t('Written')}</span>
                <span>{k + 1} / {built.qs.length}</span>
              </small>
              {q.kind === 'tf' ? (
                <h2 className="mb-5 text-[26px] font-semibold leading-snug">
                  {c.term} <span className="font-light text-mute">=</span> <span className="font-light">{cardOf(q.shownDefId!).def}</span>
                </h2>
              ) : (
                <h2 className="mb-5 text-[28px] font-semibold leading-snug">
                  {c.image && <img src={c.image} alt="" className="mb-2 max-h-28 rounded-xl" />}
                  {c.term}
                </h2>
              )}
              {q.kind === 'mc' && (
                <div className="flex flex-col gap-2.5">
                  {q.options!.map((oid) => (
                    <button key={oid} disabled={done} className={`opt ${optClass({ picked: ans[q.id] === oid, right: oid === q.cardId })}`} onClick={() => setAns((a) => ({ ...a, [q.id]: oid }))}>
                      {cardOf(oid).def}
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
              {q.kind === 'wr' && (
                <>
                  <input className={`inp ${done ? (ok ? '!border-ok' : '!border-bad') : ''}`} disabled={done} value={String(ans[q.id] ?? '')} onChange={(e) => setAns((a) => ({ ...a, [q.id]: e.target.value }))} placeholder={t('Type the definition')} aria-label={t('Your answer')} autoComplete="off" autoCapitalize="off" />
                  {done && !ok && <p className="mt-2.5 text-[17px] text-okl">{t('Correct answer')}: {c.def}</p>}
                </>
              )}
            </div>
          );
        })}

        {built.matchIds.length > 0 && (
          <div className="rounded-[26px] bg-s2 p-5">
            <small className="mb-3 block text-[15px] text-mute">{t('Matching')}</small>
            <div className="space-y-3">
              {built.matchIds.map((mid) => {
                const picked = mAns[mid] ?? '';
                const ok = done && picked === mid;
                return (
                  <div key={mid}>
                    <div className="mb-1.5 text-[20px] font-semibold">{cardOf(mid).term}</div>
                    <select
                      disabled={done}
                      value={picked}
                      onChange={(e) => setMAns((m) => ({ ...m, [mid]: e.target.value }))}
                      aria-label={cardOf(mid).term}
                      className={`inp !py-3 ${done ? (ok ? '!border-ok' : '!border-bad') : ''}`}
                    >
                      <option value="">—</option>
                      {built.matchDefOrder.map((d) => (
                        <option key={d} value={d}>
                          {cardOf(d).def}
                        </option>
                      ))}
                    </select>
                    {done && !ok && <p className="mt-1 text-[15px] text-okl">{t('Correct answer')}: {cardOf(mid).def}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {done ? (
          <div className="flex flex-col gap-3 pt-2">
            <button className="btn" onClick={() => { setPhase('setup'); setResult(null); window.scrollTo(0, 0); }}>
              {t('New test')}
            </button>
            <button className="btn-sec" onClick={() => toSet(id)}>
              {t('Back to set')}
            </button>
          </div>
        ) : (
          <button className="btn" onClick={submit}>
            {t('Submit test')}
          </button>
        )}
      </div>
    </section>
  );
}
