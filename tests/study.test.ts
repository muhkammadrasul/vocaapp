import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMastered, learnAnswer, nextQueue, pickRound, ROUND, typeBag } from '../src/lib/learn.ts';
import { applyAnswer, blankSentence, BOX_MS, buildTest, isAnswerCorrect, maskWord, matchLimit, matchPairs, parseBulk, POINTS, type TestConfig } from '../src/lib/study.ts';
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

const cards = (n: number) => Array.from({ length: n }, (_, i) => ({ id: 'c' + i, term: 'term' + i, def: 'def' + i }));
const set = { cards: cards(30) } as StudySet;
const all: TestConfig = { count: 20, mc: true, tf: true, wr: true, fb: true, match: true, dir: 'both', minutes: 0 };

test('test tuzish: moslash bilan birga jami so‘ralgan sondan oshmaydi, takrorsiz', () => {
  for (let run = 0; run < 20; run++) {
    const b = buildTest(set, all);
    const ids = [...b.qs.map((q) => q.cardId), ...b.matchIds];
    assert.equal(ids.length, 20);
    assert.equal(new Set(ids).size, 20);
    assert.ok(b.matchIds.length >= 2 && b.matchIds.length <= 5);
    assert.deepEqual(new Set(b.qs.map((q) => q.kind)), new Set(['mc', 'tf', 'wr', 'fb']));
  }
});

test('test tuzish: faqat bitta tur, yo‘nalish va faqat xatolar', () => {
  const b = buildTest(set, { ...all, tf: false, wr: false, fb: false, match: false, dir: 'dt' });
  assert.ok(b.qs.every((q) => q.kind === 'mc' && q.dir === 'dt' && q.options?.includes(q.cardId)));
  const only = buildTest(set, { ...all, count: 3 }, ['c1', 'c2', 'c3']);
  assert.deepEqual([...only.qs.map((q) => q.cardId), ...only.matchIds].sort(), ['c1', 'c2', 'c3']);
  const onlyMatch = buildTest(set, { ...all, mc: false, tf: false, wr: false, fb: false, count: 12 });
  assert.equal(onlyMatch.matchIds.length, 12);
  assert.equal(onlyMatch.qs.length, 0);
});

test('ballar: oson 1, o‘rta 2, qiyin 3', () => {
  assert.deepEqual(POINTS, { mc: 1, tf: 1, match: 2, wr: 3, fb: 3 });
});

test('bo‘sh joy: misol gapda so‘z yashiriladi, aks holda harflar', () => {
  assert.equal(blankSentence('Open the window, please.', 'window'), 'Open the _____, please.');
  assert.equal(blankSentence('Window cleaners work hard.', 'window'), '_____ cleaners work hard.');
  assert.equal(blankSentence('Many windows here.', 'window'), null);
  assert.equal(blankSentence(undefined, 'window'), null);
  assert.equal(maskWord('window'), 'w _ _ _ _ w');
  assert.equal(maskWord('go'), 'g _');
});

test('Learn: 3 marta ketma-ket to‘g‘ri bo‘lsa o‘zlashtirildi, xato uzadi', () => {
  let p = learnAnswer(undefined, true);
  p = learnAnswer(p, true);
  assert.ok(!isMastered(p));
  p = learnAnswer(p, true);
  assert.ok(isMastered(p));
  assert.equal(learnAnswer(p, false).streak, 0);
  // boshqa rejimdagi xato ham ketma-ketlikni uzadi, to'g'ri javob esa oshirmaydi
  assert.equal(applyAnswer(p, false).streak, 0);
  assert.equal(applyAnswer(learnAnswer(undefined, true), true).streak, 1);
});

test('Learn: davra 10 ta, navbat va 70/30 nisbat', () => {
  assert.equal(pickRound(cards(25), {}).length, ROUND);
  const done = { box: 3, next: Date.now() + 1e9, right: 3, wrong: 0, streak: 3 };
  assert.deepEqual(pickRound(cards(2), { c0: done }, { random: false }), ['c1']);
  assert.deepEqual(pickRound(cards(2), { c0: { ...done, next: 0 } }, { random: false }), ['c0', 'c1']);
  assert.deepEqual(nextQueue(['a', 'b'], true, 1, true), ['b', 'a']);
  assert.deepEqual(nextQueue(['a', 'b'], true, 3, true), ['b']);
  assert.deepEqual(nextQueue(['a', 'b'], false, 0, true), ['b', 'a']);
  assert.deepEqual(nextQueue(['a', 'b'], false, 0, false), ['b']);
  const bag = typeBag();
  assert.equal(bag.filter((x) => x === 'mc').length, 7);
  assert.equal(bag.filter((x) => x === 'wr').length, 3);
});

test('matnli import: tab bilan 3-ustun misol gap', () => {
  assert.deepEqual(parseBulk('cat\tmushuk\tThe cat sleeps.'), [{ term: 'cat', def: 'mushuk', example: 'The cat sleeps.' }]);
});

test('Match: juftlar soni ekranga moslashadi, vaqt juft soniga bog‘liq', () => {
  assert.equal(matchPairs(20, 640), 4);
  assert.equal(matchPairs(20, 812), 6);
  assert.equal(matchPairs(20, 1000), 9);
  assert.equal(matchPairs(3, 1000), 3);
  assert.equal(matchLimit(6), 90_000);
});
