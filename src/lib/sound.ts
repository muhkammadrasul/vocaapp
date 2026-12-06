/**
 * Ovoz effektlari va titrash. Ovozlar dasturning o'zida WAV ko'rinishida yasaladi (fayl va internet kerak emas)
 * va oddiy <audio> orqali chalinadi: bu yo'l telefonlarda, iPhone'ning ovozsiz rejimida ham ishlaydi.
 */
import { getState } from './store';

type Kind = 'good' | 'bad' | 'win';
type Note = [freq: number, ms: number, delay: number, wave?: 'sine' | 'triangle'];

const NOTES: Record<Kind, Note[]> = {
  good: [[660, 110, 0], [990, 160, 80]],
  bad: [[180, 260, 0, 'triangle'], [140, 220, 120, 'triangle']],
  win: [[523, 180, 0], [659, 180, 110], [784, 180, 220], [1047, 320, 330]],
};
const MUSIC: Note[] = [262, 330, 392, 330, 294, 349, 440, 349].map((f, i) => [f, 280, i * 320]);

const RATE = 22050;
/** Notalardan 16 bitli mono WAV fayl yasaydi */
function wav(notes: Note[], volume: number, total?: number): string {
  const end = total ?? Math.max(...notes.map(([, ms, d]) => d + ms)) + 30;
  const n = Math.round((end / 1000) * RATE);
  const pcm = new Float32Array(n);
  for (const [freq, ms, delay, wave = 'sine'] of notes) {
    const from = Math.round((delay / 1000) * RATE);
    const len = Math.round((ms / 1000) * RATE);
    for (let i = 0; i < len && from + i < n; i++) {
      const t = i / RATE;
      const phase = (t * freq) % 1;
      const v = wave === 'sine' ? Math.sin(2 * Math.PI * phase) : 1 - 4 * Math.abs(phase - 0.5);
      // tez ko'tariladi, asta so'nadi: chertish ovozi chiqmaydi
      const env = Math.min(1, i / (RATE * 0.005)) * Math.pow(1 - i / len, 2);
      pcm[from + i] += v * env * volume;
    }
  }
  const buf = new ArrayBuffer(44 + n * 2);
  const dv = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  dv.setUint32(4, 36 + n * 2, true);
  str(8, 'WAVEfmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, RATE, true);
  dv.setUint32(28, RATE * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  str(36, 'data');
  dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

let ctx: AudioContext | null = null;

/** <audio> ishlamasa (yoki rad etilsa) shu zaxira yo'l: oddiy Web Audio tonlari */
function fallback(kind: Kind) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    for (const [freq, ms, delay, wave = 'sine'] of NOTES[kind]) {
      const start = ctx.currentTime + delay / 1000;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.4, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + ms / 1000);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + ms / 1000);
    }
  } catch {
    /* ovoz umuman qo'llab-quvvatlanmaydi */
  }
}

let urls: Record<Kind | 'music', string> | null = null;
const getUrls = () =>
  (urls ??=
    typeof Audio === 'undefined'
      ? null
      : { good: wav(NOTES.good, 0.6), bad: wav(NOTES.bad, 0.6), win: wav(NOTES.win, 0.6), music: wav(MUSIC, 0.18, 8 * 320) });

/** Birinchi bosishda ovoz fayllari tayyorlanadi va zaxira Web Audio ochib qo'yiladi (jim) */
export function initSound() {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    getUrls();
    try {
      ctx ??= new AudioContext();
      void ctx.resume();
    } catch {
      /* qo'llab-quvvatlanmaydi */
    }
  };
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { once: true, capture: true });
}

/** Titrash: Android telefonlarda. iPhone va kompyuterlarda qurilmaning o'zi qo'llamaydi. */
export const canVibrate = () => typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;

export function buzz(kind: Kind) {
  try {
    navigator.vibrate?.(kind === 'good' ? 70 : kind === 'bad' ? [140, 70, 140] : [80, 60, 80, 60, 220]);
  } catch {
    /* qo'llab-quvvatlanmaydi */
  }
}

let lastError = '';
/** Har safar yangi <audio>: bir-birini to'xtatib qo'yadigan umumiy holat yo'q */
export function chime(kind: Kind) {
  const src = getUrls()?.[kind];
  if (!src) return fallback(kind);
  const a = new Audio(src);
  a.play().then(
    () => (lastError = ''),
    (e) => {
      lastError = (e as Error)?.name ?? String(e);
      fallback(kind);
    }
  );
}

/** Sozlamalardagi "sinab ko'rish" tugmasi: nima ishlayotgani haqida qisqa hisobot */
export async function diagnoseSound(): Promise<string> {
  const out: string[] = [];
  const { sound, haptic } = getState().prefs;
  out.push(`Ovoz effektlari: ${sound ? 'yoqiq' : 'o‘chiq'}, titrash: ${haptic ? 'yoqiq' : 'o‘chiq'}`);
  await new Promise((r) => setTimeout(r, 300));
  try {
    const src = getUrls()?.good;
    if (!src) throw new Error('Audio yo‘q');
    const a = new Audio(src);
    a.muted = true;
    await a.play();
    a.pause();
    out.push(lastError ? 'Audio: oxirgi ovozda xato (' + lastError + '), zaxira ovoz ishlatildi' : 'Audio: ishlaydi');
  } catch (e) {
    out.push('Audio: xato (' + ((e as Error)?.name ?? e) + '), zaxira ovoz ishlatiladi');
  }
  out.push('Titrash: ' + (canVibrate() ? 'qurilma qo‘llaydi' : 'bu qurilma qo‘llamaydi'));
  try {
    out.push('Talaffuz: ' + speechSynthesis.getVoices().length + ' ta ovoz');
  } catch {
    out.push('Talaffuz: qo‘llanmaydi');
  }
  return out.join('\n');
}

/** Javobga ovoz va titrash — har biri o'z sozlamasi yoqiq bo'lsa */
export function sfx(kind: Kind) {
  const { sound, haptic } = getState().prefs;
  if (haptic) buzz(kind);
  if (sound) chime(kind);
}

let music: HTMLAudioElement | null = null;
export function stopMusic() {
  music?.pause();
}
/** O'yin uchun sokin fon musiqasi. "Ovoz effektlari" o'chiq bo'lsa chalinmaydi. */
export function startMusic() {
  if (!getState().prefs.sound) return;
  const src = getUrls()?.music;
  if (!src) return;
  music ??= new Audio(src);
  music.loop = true;
  music.currentTime = 0;
  music.play().catch(() => {});
}
