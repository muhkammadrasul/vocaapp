import { useEffect, useMemo, useRef, useState } from 'react';
import { markCard, say, setPrefs, toggleStar, useStore, recordStudy } from '../lib/store';
import { back, nav, toHome, toSet } from '../lib/router';
import { useT } from '../lib/i18n';
import { useStarred, useStudySet } from '../lib/hooks';
import { sfx } from '../lib/sound';
import { canSpeak, shuffle } from '../lib/study';
import type { Card } from '../types';
import { Bar, Empty, Icon, PageHeader, Ring, Sheet, SwitchRow, toast } from '../components/ui';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];

export default function Flashcards({ id, extra }: { id: string; extra?: { ids?: string[] } }) {
  const t = useT();
  const set = useStudySet(id);
  useEffect(() => recordStudy(id), [id]);
  const stars = useStarred(id);
  const prefs = useStore((s) => s.prefs);
  const [round, setRound] = useState(0);
  const [panel, setPanel] = useState(false);

  const deck = useMemo(() => {
    if (!set) return [];
    let cs = set.cards;
    if (extra?.ids) cs = cs.filter((c) => extra.ids!.includes(c.id));
    return prefs.shuffle ? shuffle(cs) : cs;
  }, [set?.id, extra, prefs.shuffle, round]);

  /** "Bilmayman" deyilganlar sessiya oxirida bir marta qayta ko'rsatiladi */
  const [repeat, setRepeat] = useState<Card[]>([]);
  /** har bir kartaga oxirgi qo'yilgan baho */
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [noAnim, setNoAnim] = useState(false);
  const [play, setPlay] = useState(false);
  /** qaysi hisoblagich "+1" bo'lib yonadi */
  const [bump, setBump] = useState<boolean | null>(null);
  const hist = useRef<{ id: string; prev: boolean | undefined }[]>([]);
  const busy = useRef(false);
  const cur = useRef<HTMLDivElement>(null);
  const tagNo = useRef<HTMLDivElement>(null);
  const tagOk = useRef<HTMLDivElement>(null);
  const drag = useRef({ on: false, moved: false, sx: 0, dx: 0 });

  const reset = () => {
    setI(0);
    setMarks({});
    setRepeat([]);
    setFlipped(false);
    setPlay(false);
    hist.current = [];
    busy.current = false;
  };
  useEffect(reset, [deck]);

  const total = deck.length + repeat.length;
  const card = i < deck.length ? deck[i] : repeat[i - deck.length];
  const done = deck.length > 0 && i >= total;
  const repeating = i >= deck.length && !done;
  const ok = deck.filter((c) => marks[c.id] === true).length;
  const no = deck.filter((c) => marks[c.id] === false).length;
  const knownPct = deck.length ? Math.round((ok / deck.length) * 100) : 0;

  // keep latest closures for keyboard + autoplay
  const advRef = useRef<(res: boolean | null, dir: number) => void>(() => {});
  const flipRef = useRef(flipped);
  flipRef.current = flipped;

  function resetEl() {
    const el = cur.current;
    if (!el) return;
    el.style.transition = 'none';
    el.style.transform = '';
    el.style.opacity = '1';
    void el.offsetWidth;
    el.style.transition = '';
    if (tagNo.current) tagNo.current.style.opacity = '0';
    if (tagOk.current) tagOk.current.style.opacity = '0';
  }

  function advance(res: boolean | null, dir: number) {
    if (busy.current || !card) return;
    busy.current = true;
    const nextMarks = res === null ? marks : { ...marks, [card.id]: res };
    hist.current.push({ id: card.id, prev: marks[card.id] });
    if (res !== null) {
      markCard(card.id, res);
      sfx(res ? 'good' : 'bad');
      setMarks(nextMarks);
      setBump(res);
      const tag = res ? tagOk.current : tagNo.current;
      if (tag) tag.style.opacity = '1';
    }
    // birinchi o'tish tugadi: bilinmaganlarni oxiriga qo'shamiz
    const again = i === deck.length - 1 && !repeat.length ? deck.filter((c) => nextMarks[c.id] === false) : [];
    const el = cur.current;
    if (el) {
      el.style.transition = 'transform .26s ease, opacity .26s ease';
      el.style.transform = `translateX(${dir * 620}px) rotate(${dir * 28}deg)`;
      el.style.opacity = '0';
    }
    setTimeout(() => {
      busy.current = false;
      setBump(null);
      setNoAnim(true);
      setFlipped(false);
      if (again.length) setRepeat(again);
      setI((x) => x + 1);
    }, 260);
  }
  advRef.current = advance;

  function undo() {
    if (busy.current || !hist.current.length) return toast(t('Nothing to undo'));
    const h = hist.current.pop()!;
    setMarks((m) => {
      const next = { ...m };
      if (h.prev === undefined) delete next[h.id];
      else next[h.id] = h.prev;
      return next;
    });
    if (i - 1 < deck.length) setRepeat([]);
    setNoAnim(true);
    setFlipped(false);
    setI((x) => x - 1);
  }

  useEffect(() => {
    resetEl();
    if (!noAnim) return;
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setNoAnim(false)));
    return () => cancelAnimationFrame(r);
  }, [i]);

  useEffect(() => {
    if (!play || done) return;
    const iv = setInterval(() => {
      if (!flipRef.current) setFlipped(true);
      else advRef.current(null, -1);
    }, 2200);
    return () => clearInterval(iv);
  }, [play, done]);

  useEffect(() => {
    if (prefs.autoSpeak && card && set) say(card.term, set.termLang);
  }, [i, prefs.autoSpeak, card?.id]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') advRef.current(true, 1);
      else if (e.key === 'ArrowLeft') advRef.current(false, -1);
      else if (e.key === ' ') {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  if (!set) return <Empty title={t('Set not found')} action={<button className="btn-sm" onClick={() => toHome()}>{t('Home')}</button>} />;
  if (deck.length === 0)
    return (
      <>
        <PageHeader onBack={() => back()} />
        <Empty title={t('No cards to study')} />
      </>
    );

  if (done) {
    const miss = deck.filter((c) => marks[c.id] === false).map((c) => c.id);
    const marked = ok + no;
    const pill = (label: string, v: number, cls: string) => (
      <div className={`flex items-center justify-between gap-3 rounded-full px-4 py-2 text-[17px] font-bold text-bg ${cls}`}>
        <span>{label}</span>
        <span>{v}</span>
      </div>
    );
    return (
      <section className="flex min-h-[100dvh] flex-col pb-8">
        <header className="flex items-center justify-between px-3.5 pb-2 pt-3.5">
          <button className="ib" aria-label={t('Close')} onClick={() => toSet(id)}>
            <Icon n="x" s={28} />
          </button>
          <div className="text-[22px] font-semibold">
            {deck.length} / {deck.length}
          </div>
          <span className="w-11" />
        </header>
        <Bar p={100} />
        <div className="px-5 pt-7">
          <h1 className="text-[27px] font-extrabold leading-snug">{knownPct >= 80 ? t('Great work!') : knownPct >= 50 ? t('Nice, keep going!') : t('Keep practicing')}</h1>
          <p className="mt-1 text-[17px] text-mute">{t('You went through {n} cards', { n: deck.length })}</p>
          <h2 className="mb-4 mt-7 text-[18px] font-bold text-mute">{t('Your Progress')}</h2>
          <div className="flex items-center gap-5">
            <Ring p={knownPct} size={132} sw={11} color="#2ed39b">
              <span className="text-[30px] font-extrabold">{marked ? knownPct + '%' : '✓'}</span>
            </Ring>
            <div className="min-w-0 flex-1 space-y-2.5">
              {pill(t('Know'), ok, 'bg-okl')}
              {pill(t('Still learning'), no, 'bg-warn')}
              {pill(t('Terms left'), deck.length - marked, 'bg-[#d9dcf0]')}
            </div>
          </div>
          <button className="mx-auto mt-6 block text-[17px] font-semibold text-brand2" onClick={undo}>
            {t('Back to last question')}
          </button>
        </div>
        <div className="mt-auto flex flex-col gap-3 px-5 pt-8">
          <button className="btn" onClick={() => nav('learn', id, undefined, true)}>
            {t('Practice in Learn')}
          </button>
          {miss.length > 0 && (
            <button className="btn-sec" onClick={() => nav('flash', id, { ids: miss })}>
              {t('Keep reviewing {n} terms', { n: miss.length })}
            </button>
          )}
          <button className="py-2 text-[17px] font-semibold text-brand2" onClick={() => setRound((r) => r + 1)}>
            {t('Restart Flashcards')}
          </button>
        </div>
      </section>
    );
  }

  if (!card) return null;

  const front = prefs.defFirst ? card.def : card.term;
  const backTxt = prefs.defFirst ? card.term : card.def;
  const audio = canSpeak(set.termLang);
  const starred = stars.includes(card.id);

  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.on) return;
    d.on = false;
    const el = e.currentTarget;
    el.style.transition = '';
    if (!d.moved) {
      setFlipped((f) => !f);
      return;
    }
    if (d.dx > 110) advance(true, 1);
    else if (d.dx < -110) advance(false, -1);
    else {
      el.style.transform = '';
      if (tagNo.current) tagNo.current.style.opacity = '0';
      if (tagOk.current) tagOk.current.style.opacity = '0';
    }
  };

  return (
    <section className="flex h-[100dvh] flex-col overflow-hidden select-none">
      <header className="flex items-center justify-between px-3.5 pb-2 pt-3.5">
        <button className="ib" aria-label={t('Close')} onClick={() => toSet(id)}>
          <Icon n="x" s={28} />
        </button>
        <div className="text-[22px] font-semibold" aria-live="polite">
          {repeating ? i - deck.length + 1 : i + 1} / {repeating ? repeat.length : deck.length}
        </div>
        <button className="ib" aria-label={t('Settings')} onClick={() => setPanel(true)}>
          <Icon n="gear" s={26} />
        </button>
      </header>
      <div className="my-1 mb-3.5">
        <Bar p={((repeating ? i - deck.length : i) / (repeating ? repeat.length : deck.length)) * 100} />
      </div>
      <div className="flex justify-between pb-4">
        <button onClick={() => advance(false, -1)} className={`grid h-12 min-w-[84px] place-items-center rounded-r-full border-[2.5px] border-l-0 text-[24px] font-bold ${bump === false ? 'border-warn bg-warn text-bg' : 'border-[#c75b14] bg-[#c75b1422] text-[#ff9c55]'}`} aria-label={t('Still learning')}>
          {bump === false ? '+1' : no}
        </button>
        <div className="self-center text-center text-[13px] leading-tight text-mute">
          {repeating && <b className="block text-warn">{t('Reviewing missed words')}</b>}
          {t('Known {a} of {b} · {p}%', { a: ok, b: deck.length, p: knownPct })}
        </div>
        <button onClick={() => advance(true, 1)} className={`grid h-12 min-w-[84px] place-items-center rounded-l-full border-[2.5px] border-r-0 text-[24px] font-bold ${bump === true ? 'border-okl bg-okl text-bg' : 'border-[#0f9a6c] bg-[#0f9a6c22] text-okl'}`} aria-label={t('Know')}>
          {bump === true ? '+1' : ok}
        </button>
      </div>

      <div className="relative mx-3.5 min-h-0 flex-1">
        <div className="absolute inset-x-0 bottom-3.5 top-0 translate-y-2.5 scale-[0.94] rounded-[34px] bg-[#24254d]" />
        <div
          ref={cur}
          className="flip3d absolute inset-x-0 bottom-3.5 top-0 cursor-grab rounded-[34px] active:cursor-grabbing"
          style={{ touchAction: 'pan-y' }}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button') || busy.current) return;
            drag.current = { on: true, moved: false, sx: e.clientX, dx: 0 };
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.style.transition = 'none';
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d.on) return;
            d.dx = e.clientX - d.sx;
            if (Math.abs(d.dx) > 8) d.moved = true;
            if (!d.moved) return;
            e.currentTarget.style.transform = `translateX(${d.dx}px) rotate(${d.dx / 18}deg)`;
            if (tagNo.current) tagNo.current.style.opacity = String(Math.min(1, Math.max(0, -d.dx / 90)));
            if (tagOk.current) tagOk.current.style.opacity = String(Math.min(1, Math.max(0, d.dx / 90)));
          }}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          role="button"
          tabIndex={0}
          aria-label={t('Flashcard. Press space to flip.')}
        >
          <div className={`flip-inner ${flipped ? 'flipped' : ''} ${noAnim ? 'nt' : ''}`}>
            {[front, backTxt].map((txt, k) => (
              <div
                key={k}
                className={`flip-face ${k ? 'flip-back' : ''} grid place-items-center rounded-[34px] border border-[#444880] bg-gradient-to-b from-[#383a68] to-[#2b2d57] px-7 py-14 text-center shadow-[0_14px_40px_#00000066]`}
                aria-hidden={(k === 1) !== flipped}
              >
                <div>
                  {card.image && <img src={card.image} alt="" className="mx-auto mb-4 max-h-[150px] rounded-2xl" draggable={false} />}
                  <span className={`block leading-snug ${k ? 'text-[32px] font-normal' : 'text-[34px] font-light'}`}>{txt}</span>
                  {k === 1 && prefs.showExample && card.example && <p className="mt-4 text-[18px] italic text-mute">{card.example}</p>}
                </div>
              </div>
            ))}
          </div>
          <div ref={tagNo} className="pointer-events-none absolute inset-0 z-[4] grid place-items-center rounded-[34px] border-[3px] border-warn bg-[#222346] text-[30px] font-extrabold text-warn opacity-0">
            {t('Still learning')}
          </div>
          <div ref={tagOk} className="pointer-events-none absolute inset-0 z-[4] grid place-items-center rounded-[34px] border-[3px] border-okl bg-[#222346] text-[30px] font-extrabold text-okl opacity-0">
            {t('Know')}
          </div>
          {audio && (
            <button className="absolute left-4 top-5 z-[3] grid h-11 w-11 place-items-center rounded-full text-[#e0e4ff]" aria-label={t('Listen')} onClick={() => say(card.term, set.termLang)}>
              <Icon n="spk" s={26} />
            </button>
          )}
          <button className={`absolute right-4 top-5 z-[3] grid h-11 w-11 place-items-center rounded-full ${starred ? 'text-gold' : 'text-[#e0e4ff]'}`} aria-label={t('Star')} aria-pressed={starred} onClick={() => toggleStar(id, card.id)}>
            <Icon n={starred ? 'starF' : 'star'} s={28} />
          </button>
        </div>
      </div>

      <footer className="flex items-center justify-between gap-3 px-4 pb-5 pt-1">
        <button className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full text-[#e0e4ff] active:bg-s2" aria-label={t('Undo')} onClick={undo}>
          <Icon n="undo" s={28} />
        </button>
        <p className="text-center text-[15px] leading-tight text-mute">
          {i > 0 ? t('Tap the gear to customize') : flipped ? t('Swipe right to mark “Know”') : t('Swipe left to mark “Still learning”')}
        </p>
        <button className={`grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full ${play ? 'bg-s2 text-white' : 'text-[#e0e4ff]'} active:bg-s2`} aria-label={play ? t('Pause autoplay') : t('Autoplay')} aria-pressed={play} onClick={() => setPlay((p) => !p)}>
          <Icon n={play ? 'pause' : 'play'} s={26} />
        </button>
      </footer>

      {panel && (
        <Sheet title={t('Options')} onClose={() => setPanel(false)}>
          <SwitchRow label={t('Shuffle')} on={prefs.shuffle} onChange={(v) => setPrefs({ shuffle: v })} />
          <SwitchRow label={t('Start with definition')} on={prefs.defFirst} onChange={(v) => setPrefs({ defFirst: v })} />
          <SwitchRow label={t('Show example sentence')} on={prefs.showExample} onChange={(v) => setPrefs({ showExample: v })} />
          {audio && (
            <>
              <SwitchRow label={t('Speak terms automatically')} on={prefs.autoSpeak} onChange={(v) => setPrefs({ autoSpeak: v })} />
              <div className="py-3">
                <div className="mb-2 text-[19px]">{t('Audio speed')}</div>
                <div className="flex gap-2" role="radiogroup" aria-label={t('Audio speed')}>
                  {SPEEDS.map((v) => (
                    <button key={v} role="radio" aria-checked={prefs.speed === v} onClick={() => setPrefs({ speed: v })} className={`flex-1 rounded-full py-2.5 text-[15px] font-semibold ${prefs.speed === v ? 'bg-brand' : 'bg-s2'}`}>
                      {v}x
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </Sheet>
      )}
    </section>
  );
}
