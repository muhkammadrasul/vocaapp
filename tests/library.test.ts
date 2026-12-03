import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { parseCsv, parseXlsx, rowsToCards } from '../src/lib/importFile.ts';
import {
  autoGroups, duplicateTerms, isDifficult, isExpired, isSubstantialChange, matchesQuery, parseTags, sortSets, trashDaysLeft, virtualCards,
} from '../src/lib/library.ts';
import type { Progress, StudySet } from '../src/types.ts';

const set = (id: string, over: Partial<StudySet> = {}) =>
  ({ id, title: id, description: '', ownerName: 'Ali', cards: [{ id: id + '1', term: 'apple', def: 'olma' }, { id: id + '2', term: 'door', def: 'eshik' }], createdAt: 1, lastOpened: 1, ...over }) as StudySet;
const p = (wrong: number, streak?: number): Progress => ({ box: 0, next: 0, right: 0, wrong, streak });

test('qiyin so‘z: 2+ xato va o‘zlashtirilmagan', () => {
  assert.ok(!isDifficult(undefined));
  assert.ok(!isDifficult(p(1)));
  assert.ok(isDifficult(p(2)));
  assert.ok(!isDifficult(p(5, 3)));
  const sets = [set('a'), set('arx', { status: 'archived' }), set('qor', { status: 'draft' })];
  const progress = { a1: p(2), a2: p(4), arx1: p(9), qor1: p(9) };
  assert.deepEqual(virtualCards('difficult', sets, progress, {}).map((c) => c.id), ['a2', 'a1']);
  assert.deepEqual(virtualCards('starred', sets, progress, { a: ['a1'], arx: ['arx1'] }).map((c) => c.id), ['a1']);
});

test('qidiruv: nom, so‘z, tarjima, muallif, teg', () => {
  const s = set('Travel', { tags: ['airport'] });
  for (const q of ['trav', 'APPLE', 'eshik', 'ali', 'airport', '']) assert.ok(matchesQuery(s, q), q);
  assert.ok(!matchesQuery(s, 'banana'));
});

test('saralash va avtomatik guruhlar', () => {
  const sets = [set('b', { createdAt: 5, lastOpened: 1, level: 'b1' }), set('a', { createdAt: 1, lastOpened: 9, level: 'a1', category: 'IELTS' }), set('c', { createdAt: 3, lastOpened: 5, level: 'a1' })];
  assert.deepEqual(sortSets(sets, 'alpha', {}).map((s) => s.id), ['a', 'b', 'c']);
  assert.deepEqual(sortSets(sets, 'created', {}).map((s) => s.id), ['b', 'c', 'a']);
  assert.deepEqual(sortSets(sets, 'opened', {}).map((s) => s.id), ['a', 'c', 'b']);
  assert.deepEqual(sortSets(sets, 'studied', { c: 4, b: 1 }).map((s) => s.id), ['c', 'b', 'a']);
  assert.deepEqual(autoGroups(sets).map((g) => [g.key, g.ids.length]), [['level:a1', 2], ['level:b1', 1], ['cat:IELTS', 1]]);
});

test('tahrir: takror so‘z, tub o‘zgarish, teglar, 30 kunlik muddat', () => {
  assert.deepEqual(duplicateTerms([{ id: '1', term: 'Cat', def: 'x' }, { id: '2', term: 'cat ', def: 'y' }]), ['cat']);
  const c = { id: '1', term: 'recieve', def: 'qabul qilmoq' };
  assert.ok(!isSubstantialChange(c, { ...c, term: 'receive' }));
  assert.ok(isSubstantialChange(c, { ...c, term: 'window' }));
  assert.ok(isSubstantialChange(c, { ...c, def: 'deraza' }));
  assert.deepEqual(parseTags(' #a, b ,a,, c'), ['a', 'b', 'c']);
  const day = 86_400_000;
  assert.equal(trashDaysLeft(0, 5 * day), 25);
  assert.ok(!isExpired(0, 29 * day));
  assert.ok(isExpired(0, 30 * day));
});

test('CSV: qo‘shtirnoq, ajratgich va sarlavha qatori', () => {
  assert.deepEqual(rowsToCards(parseCsv('term,definition,example\napple,"olma, qizil",I eat an apple.\n,boş\n')), [{ term: 'apple', def: 'olma, qizil', example: 'I eat an apple.' }]);
  assert.deepEqual(parseCsv('﻿a;"b ""c"""\r\nd;e'), [['a', 'b "c"'], ['d', 'e']]);
});

/** Sinov uchun kichik xlsx (zip) yasaydi */
function zip(files: Record<string, string>): ArrayBuffer {
  const parts: Buffer[] = [], central: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = deflateRawSync(Buffer.from(text)), n = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(Buffer.byteLength(text), 22); local.writeUInt16LE(n.length, 26);
    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0); head.writeUInt16LE(8, 10); head.writeUInt32LE(data.length, 20); head.writeUInt32LE(Buffer.byteLength(text), 24); head.writeUInt16LE(n.length, 28); head.writeUInt32LE(offset, 42);
    parts.push(local, n, data); central.push(head, n);
    offset += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  const all = Buffer.concat([...parts, dir, end]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer;
}

test('Excel: umumiy satrlar, ichki satr, bo‘sh ustun va belgilar', async () => {
  const buf = zip({
    'xl/sharedStrings.xml': '<sst><si><t>apple</t></si><si><r><t>ol</t></r><r><t xml:space="preserve">ma</t></r></si></sst>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>' +
      '<row r="2"><c r="A2" t="inlineStr"><is><t>salt &amp; pepper</t></is></c><c r="B2" t="str"><v>tuz va murch</v></c><c r="C2"><v>5</v></c></row><row r="3"/>' +
      '<row r="4"><c r="A4" s="1"/><c r="B4" t="s"><v>1</v></c></row></sheetData></worksheet>',
  });
  assert.deepEqual(await parseXlsx(buf), [['apple', 'olma'], ['salt & pepper', 'tuz va murch', '5'], ['', 'olma']]);
  await assert.rejects(parseXlsx(new TextEncoder().encode('bu excel emas, oddiy matn fayli').buffer as ArrayBuffer));
});
