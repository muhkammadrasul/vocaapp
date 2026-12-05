/** Qisqa ovoz effektlari (fayl kerak emas, internetsiz ham ishlaydi) */
import { getState } from './store';

let ctx: AudioContext | null = null;

function tone(freq: number, ms: number, delay = 0, type: OscillatorType = 'sine', volume = 0.25) {
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + ms / 1000);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + ms / 1000);
}

type Kind = 'good' | 'bad' | 'win';

/** Titrash faqat sensorli, qo'llaydigan qurilmada bor (Android); iPhone va kompyuterda yo'q */
export const canVibrate = () => typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;

export function buzz(kind: Kind) {
  navigator.vibrate?.(kind === 'good' ? 50 : kind === 'bad' ? [90, 50, 90] : [50, 40, 50, 40, 140]);
}

export function chime(kind: Kind) {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    if (kind === 'good') {
      tone(660, 110);
      tone(990, 140, 0.08);
    } else if (kind === 'bad') tone(180, 220, 0, 'triangle');
    else [523, 659, 784, 1047].forEach((f, i) => tone(f, 180, i * 0.11));
  } catch {
    /* ovoz qo'llab-quvvatlanmaydi */
  }
}

/** Javobga ovoz va titrash — har biri o'z sozlamasi yoqiq bo'lsa */
export function sfx(kind: Kind) {
  const { sound, haptic } = getState().prefs;
  if (haptic) buzz(kind);
  if (sound) chime(kind);
}

let music: ReturnType<typeof setInterval> | undefined;
export function stopMusic() {
  clearInterval(music);
}
/** O'yin uchun sokin fon musiqasi (fayl kerak emas). "Ovoz effektlari" o'chiq bo'lsa chalinmaydi. */
export function startMusic() {
  stopMusic();
  if (!getState().prefs.sound) return;
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const notes = [262, 330, 392, 330, 294, 349, 440, 349];
    let i = 0;
    music = setInterval(() => tone(notes[i++ % notes.length], 280, 0, 'sine', 0.05), 320);
  } catch {
    /* ovoz qo'llab-quvvatlanmaydi */
  }
}
