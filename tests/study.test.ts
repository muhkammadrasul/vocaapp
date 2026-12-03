import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyAnswer, BOX_MS, buildTest, isAnswerCorrect, parseBulk } from '../src/lib/study.ts';
import type { StudySet } from '../src/types.ts';

test('javob: katta-kichik harf, apostrof va muqobillar', () => {
  assert.ok(isAnswerCorrect("OQITUVCHI", "o'qituvchi"));
  assert.ok(isAnswerCorrect('harf', 'xat / harf'));
  assert.ok(!isAnswerCorrect('', 'xat'));
  assert.ok(!isAnswerCorrect('deraza', 'eshik'));
});

test('takrorlash: to‘g‘ri javob quti oshiradi, xato tushiradi', () => {
  const a = applyAnswer(undefined, true, 1000);
  assert.deepEqual(a, { box: 1, next: 1000 + BOX_MS[1], right: 1, wrong: 0 });
  const b = applyAnswer({ box: 4, next: 0, right: 4, wrong: 0 }, false, 1000);
  assert.deepEqual(b, { box: 2, next: 1000, right: 4, wrong: 1 });
});

test('matnli import turli ajratgichlarni taniydi', () => {
  assert.deepEqual(parseBulk('apple - olma\nbook: kitob\n\nbad line'), [
    { term: 'apple', def: 'olma' },
    { term: 'book', def: 'kitob' },
  ]);
});

test('test tuzish: so‘ralgan savol soni va moslash juftlari', () => {
  const set = { cards: Array.from({ length: 8 }, (_, i) => ({ id: 'c' + i, term: 't' + i, def: 'd' + i })) } as StudySet;
  const built = buildTest(set, { count: 5, mc: true, tf: true, wr: true, match: true });
  assert.equal(built.qs.length, 5);
  assert.equal(built.matchIds.length, 5);
  assert.equal(new Set(built.qs.map((q) => q.cardId)).size, 5);
});
