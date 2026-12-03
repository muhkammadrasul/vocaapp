import { useEffect, useMemo, useRef, useState } from 'react';
import { markCard, toggleStar, useStore } from '../lib/store';
import { back, nav, toHome, toSet } from '../lib/router';
import { useT } from '../lib/i18n';
import { useSet, EMPTY } from '../lib/hooks';
import { shuffle, speak } from '../lib/study';
import { Bar, Empty, Icon, PageHeader, Ring, toast } from '../components/ui';

export default function Flashcards({ id, extra }: { id: string; extra?: { ids?: string[] } }) {
  const t = useT();
  const set = useSet(id);
  const stars = useStore((s) => s.starred[id] ?? EMPTY);
  const [cfg, setCfg] = useState({ shuffle: true, defFirst: false, autoSpeak: false });
  const [round, setRound] = useState(0);
  const [panel, setPanel] = useState(false);

  const deck = useMemo(() => {
    if (!set) return [];
    let cs = set.cards;
    if (extra?.ids) cs = cs.filter((c) => extra.ids!.includes(c.id));
    return cfg.shuffle ? shuffle(cs) : cs;
  }, [set?.id, extra, cfg.shuffle, round]);

  const [i, setI] = useState(0);
  const [ok, setOk] = useState(0);
  const [no, setNo] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [noAnim, setNoAnim] = useState(false);
  const [play, setPlay] = useState(false);
  const hist = useRef<{ id: string; res: boolean | null }[]>([]);
  const missed = useRef<string[]>([]);
  const busy = useRef(false);
  const cur = useRef<HTMLDivElement>(null);
  const tagNo = useRef<HTMLDivElement>(null);
  const tagOk = useRef<HTMLDivElement>(null);
  const drag = useRef({ on: false, moved: false, sx: 0, dx: 0 });

  const reset = () => {
    setI(0);
    setOk(0);
    setNo(0);
    setFlipped(false);
    setPlay(false);
    hist.current = [];
    missed.current = [];
    busy.current = false;
  };
  useEffect(reset, [deck]);

  const card = deck[i];
  const done = deck.length > 0 && i >= deck.length;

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
    if (res !== null) {
      markCard(card.id, res);
      hist.current.push({ id: card.id, res });
      if (res) setOk((o) => o + 1);
      else {
        setNo((n) => n + 1);
        missed.current.push(card.id);
      }
    } else hist.current.push({ id: card.id, res: null });
    const el = cur.current;
    if (el) {
      el.style.transition = 'transform .26s ease, opacity .26s ease';
      el.style.transform = `translateX(${dir * 620}px) rotate(${dir * 28}deg)`;
      el.style.opacity = '0';
    }
    setTimeout(() => {
      busy.current = false;
      setNoAnim(true);
      setFlipped(false);
      setI((x) => x + 1);
    }, 260);
  }
  advRef.current = advance;

  function undo() {
    if (busy.current || !hist.current.length) return toast(t('Nothing to undo'));
    const h = hist.current.pop()!;
    if (h.res === true) setOk((o) => o - 1);
    else if (h.res === false) {
      setNo((n) => n - 1);
      const k = missed.current.lastIndexOf(h.id);
      if (k > -1) missed.current.splice(k, 1);
    }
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
    if (cfg.autoSpeak && card && set) speak(card.term, set.termLang);
  }, [i, cfg.autoSpeak, card?.id]);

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
    const tot = ok + no;
    const p = tot ? Math.round((ok / tot) * 100) : 0;
    const miss = Array.from(new Set(missed.current));
    return (
      <section className="px-5 pb-10 pt-8 text-center">
        <div className="mx-auto my-3 w-fit">
          <Ring p={p} size={170} sw={14} color="#2ed39b">
            <span className="text-[42px] font-extrabold">{tot ? p + '%' : '✓'}</span>
          </Ring>
        </div>
        <h1 className="mb-1.5 mt-4 text-[30px] font-extrabold">{p >= 80 ? t('Great work!') : p >= 50 ? t('Nice, keep going!') : t('Keep practicing')}</h1>
        <p className="mb-6 text-[18px] text-mute">{t('You went through {n} cards', { n: deck.length })}</p>
        <div className="mb-7 flex gap-3">
          <div className="flex-1 rounded-2xl bg-s2 p-4 text-[34px] font-extrabold text-[#ff9c55]">
            {no}
            <span className="block text-[15px] font-medium text-mute">{t('Still learning')}</span>
          </div>
          <div className="flex-1 rounded-2xl bg-s2 p-4 text-[34px] font-extrabold text-okl">
            {ok}
            <span className="block text-[15px] font-medium text-mute">{t('Know')}</span>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          {miss.length > 0 && (
            <button className="btn" onClick={() => nav('flash', id, { ids: miss })}>
              {t('Keep reviewing {n} terms', { n: miss.length })}
            </button>
          )}
          <button className={miss.length ? 'btn-sec' : 'btn'} onClick={() => setRound((r) => r + 1)}>
            {t('Restart Flashcards')}
          </button>
          <button className="btn-sec" onClick={() => toSet(id)}>
            {t('Back to set')}
          </button>
        </div>
      </section>
    );
  }

  const front = cfg.defFirst ? card.def : card.term;
  const backTxt = cfg.defFirst ? card.term : card.def;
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
          {i + 1} / {deck.length}
        </div>
        <button className="ib" aria-label={t('Settings')} onClick={() => setPanel(true)}>
          <Icon n="gear" s={26} />
        </button>
      </header>
      <div className="my-1 mb-3.5">
        <Bar p={(i / deck.length) * 100} />
      </div>
      <div className="flex justify-between pb-4">
        <div className="grid h-12 min-w-[84px] place-items-center rounded-r-full border-[2.5px] border-l-0 border-[#c75b14] bg-[#c75b1422] text-[24px] font-bold text-[#ff9c55]" aria-label={t('Still learning')}>
          {no}
        </div>
        <div className="grid h-12 min-w-[84px] place-items-center rounded-l-full border-[2.5px] border-r-0 border-[#0f9a6c] bg-[#0f9a6c22] text-[24px] font-bold text-okl" aria-label={t('Know')}>
          {ok}
        </div>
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
                </div>
              </div>
            ))}
          </div>
          <div ref={tagNo} className="pointer-events-none absolute left-14 top-9 z-[4] -rotate-12 rounded-2xl border-[3px] border-warn px-4 py-1.5 text-[22px] font-extrabold tracking-wide text-warn opacity-0">
            {t('STILL LEARNING')}
          </div>
          <div ref={tagOk} className="pointer-events-none absolute right-14 top-9 z-[4] rotate-12 rounded-2xl border-[3px] border-okl px-4 py-1.5 text-[22px] font-extrabold tracking-wide text-okl opacity-0">
            {t('KNOW')}
          </div>
          <button className="absolute left-4 top-5 z-[3] grid h-11 w-11 place-items-center rounded-full text-[#e0e4ff]" aria-label={t('Listen')} onClick={() => speak(card.term, set.termLang)}>
            <Icon n="spk" s={26} />
          </button>
          <button className={`absolute right-4 top-5 z-[3] grid h-11 w-11 place-items-center rounded-full ${starred ? 'text-gold' : 'text-[#e0e4ff]'}`} aria-label={t('Star')} aria-pressed={starred} onClick={() => toggleStar(id, card.id)}>
            <Icon n={starred ? 'starF' : 'star'} s={28} />
          </button>
        </div>
      </div>

      <p className="pb-1 pt-2 text-center text-[13px] text-mute">{flipped ? t('Swipe right if you know it, left if not') : t('Tap the card to flip')}</p>
      <footer className="flex items-center justify-between px-6 pb-6">
        <button className="grid h-[52px] w-[52px] place-items-center rounded-full text-[#8f97c8] active:bg-s2" aria-label={t('Undo')} onClick={undo}>
          <Icon n="undo" s={28} />
        </button>
        <div className="flex gap-3">
          <button className="grid h-[52px] w-[52px] place-items-center rounded-full bg-[#3d1f15] text-[#ff9c55]" aria-label={t('Still learning')} onClick={() => advance(false, -1)}>
            <Icon n="x" s={26} />
          </button>
          <button className="grid h-[52px] w-[52px] place-items-center rounded-full bg-[#0d3324] text-okl" aria-label={t('Know')} onClick={() => advance(true, 1)}>
            <Icon n="check" s={26} />
          </button>
        </div>
        <button className={`grid h-[52px] w-[52px] place-items-center rounded-full ${play ? 'bg-s2 text-white' : 'text-[#8f97c8]'} active:bg-s2`} aria-label={play ? t('Pause autoplay') : t('Autoplay')} aria-pressed={play} onClick={() => setPlay((p) => !p)}>
          <Icon n={play ? 'pause' : 'play'} s={26} />
        </button>
      </footer>

      {panel && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55" onClick={() => setPanel(false)}>
          <div className="w-full max-w-[560px] rounded-t-[28px] bg-s1 p-5 pb-8" style={{ animation: 'sheetIn .22s ease' }} onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-3 text-[22px] font-bold">{t('Options')}</h3>
            {(
              [
                ['shuffle', t('Shuffle')],
                ['defFirst', t('Start with definition')],
                ['autoSpeak', t('Speak terms automatically')],
              ] as const
            ).map(([k, label]) => (
              <button key={k} role="switch" aria-checked={cfg[k]} onClick={() => setCfg((c) => ({ ...c, [k]: !c[k] }))} className="flex w-full items-center justify-between py-3.5 text-left text-[19px]">
                {label}
                <span className={`relative h-8 w-14 rounded-full transition ${cfg[k] ? 'bg-ok' : 'bg-s3'}`}>
                  <i className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${cfg[k] ? 'left-7' : 'left-1'}`} />
                </span>
              </button>
            ))}
            <button className="btn mt-3" onClick={() => setPanel(false)}>
              {t('Done')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
