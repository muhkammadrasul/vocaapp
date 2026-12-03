/** Learn rejimi qoidalari (ekrandan mustaqil, testda tekshiriladi) */
import type { Card, Progress } from '../types';
import { applyAnswer, shuffle } from './study.ts';

/** So'z ketma-ket shuncha marta to'g'ri topilsa o'zlashtirilgan */
export const MASTERY = 3;
export const ROUND = 10;

export const isMastered = (p: Progress | undefined) => (p?.streak ?? 0) >= MASTERY;

export function learnAnswer(p: Progress | undefined, ok: boolean, now = Date.now()): Progress {
  const next = applyAnswer(p, ok, now);
  return { ...next, streak: ok ? (p?.streak ?? 0) + 1 : 0 };
}

/**
 * Bitta davra: avval kuni kelgan takrorlash, keyin boshlab qo'yilgan, keyin yangi so'zlar.
 * `practice` bo'lsa o'zlashtirilganlardan ham olinadi (hammasi tugagan to'plam uchun).
 */
export function pickRound(
  cards: Card[],
  progress: Record<string, Progress>,
  { size = ROUND, random = true, practice = false, now = Date.now() } = {}
): string[] {
  const order = (list: Card[]) => (random ? shuffle(list) : list);
  if (practice) return order(cards).slice(0, size).map((c) => c.id);
  const due = cards.filter((c) => isMastered(progress[c.id]) && progress[c.id].next <= now);
  const pending = cards.filter((c) => !isMastered(progress[c.id]));
  const started = pending.filter((c) => progress[c.id]);
  const fresh = pending.filter((c) => !progress[c.id]);
  return [...order(due), ...order(started), ...order(fresh)].slice(0, size).map((c) => c.id);
}

/** Javobdan keyingi navbat: o'zlashtirilgani chiqadi, qolgani oxiriga o'tadi */
export function nextQueue(queue: string[], ok: boolean, streak: number, retry: boolean): string[] {
  const [head, ...rest] = queue;
  if (ok && streak >= MASTERY) return rest;
  if (!ok && !retry) return rest;
  return [...rest, head];
}

export type LearnType = 'mc' | 'wr';
/** Har 10 savolda 7 tasi variant tanlash, 3 tasi yozish */
export const typeBag = (): LearnType[] => shuffle<LearnType>(['mc', 'mc', 'mc', 'mc', 'mc', 'mc', 'mc', 'wr', 'wr', 'wr']);
