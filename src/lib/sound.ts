/** Qisqa ovoz effektlari (fayl kerak emas, internetsiz ham ishlaydi) */
import { getState } from './store';

let ctx: AudioContext | null = null;

function tone(freq: number, ms: number, delay = 0, type: OscillatorType = 'sine') {
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.09, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + ms / 1000);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + ms / 1000);
}

export function sfx(kind: 'good' | 'bad' | 'win') {
  const { sound, haptic } = getState().prefs;
  if (haptic) navigator.vibrate?.(kind === 'good' ? 20 : kind === 'bad' ? [60, 40, 60] : [30, 40, 30, 40, 80]);
  if (!sound) return;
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
