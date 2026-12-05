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

let players: Record<Kind | 'music', HTMLAudioElement> | null = null;
function getPlayers() {
  if (players || typeof Audio === 'undefined') return players;
  const make = (src: string) => {
    const a = new Audio(src);
    a.preload = 'auto';
    return a;
  };
  players = {
    good: make(wav(NOTES.good, 0.6)),
    bad: make(wav(NOTES.bad, 0.6)),
    win: make(wav(NOTES.win, 0.6)),
    music: make(wav(MUSIC, 0.18, 8 * 320)),
  };
  players.music.loop = true;
  return players;
}

/**
 * Brauzerlar ovozni faqat foydalanuvchi bosganidan keyin ruxsat beradi. Birinchi bosishda hamma ovoz
 * jimgina bir marta "ishga tushiriladi": keyin ular istalgan paytda chalinadi (masalan, o'yindagi taymer).
 */
let unlocked = false;
export function initSound() {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    const p = getPlayers();
    if (!p) return;
    for (const a of Object.values(p)) {
      a.muted = true;
      a.play()
        .then(() => {
          a.pause();
          a.currentTime = 0;
        })
        .catch(() => {})
        .finally(() => {
          a.muted = false;
        });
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

export function chime(kind: Kind) {
  const a = getPlayers()?.[kind];
  if (!a) return;
  a.muted = false;
  a.currentTime = 0;
  a.play().catch(() => {});
}

/** Javobga ovoz va titrash — har biri o'z sozlamasi yoqiq bo'lsa */
export function sfx(kind: Kind) {
  const { sound, haptic } = getState().prefs;
  if (haptic) buzz(kind);
  if (sound) chime(kind);
}

export function stopMusic() {
  const m = players?.music;
  if (m) {
    m.pause();
    m.currentTime = 0;
  }
}
/** O'yin uchun sokin fon musiqasi. "Ovoz effektlari" o'chiq bo'lsa chalinmaydi. */
export function startMusic() {
  if (!getState().prefs.sound) return;
  const m = getPlayers()?.music;
  if (!m) return;
  m.muted = false;
  m.play().catch(() => {});
}
