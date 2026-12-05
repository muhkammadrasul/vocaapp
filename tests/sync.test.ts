/** Sinxronlash qoidalari: mehmon ma'lumotini ko'chirish, rejalash va birlashtirish */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { adopt, allRows, hasUnsynced, emptyMarks, fromRemote, isUuid, mediaPath, payload, mergeAttempts, mergeFolders, mergeSets, planSets, setMark, type RemoteSet } from '../src/lib/sync.ts';

const id = () => crypto.randomUUID();
const set = (over: object = {}): any => ({
  id: id(), ownerId: 'me', ownerName: 'Men', title: 'Mevalar', description: '', isPublic: false, folderId: null,
  termLang: 'en-US', defLang: 'uz-UZ', cards: [{ id: id(), term: 'apple', def: 'olma' }], createdAt: 1, updatedAt: 2, lastOpened: 0, lastTest: null, ...over,
});
const state = (over: object = {}): any => ({
  profile: { id: 'me', name: 'Men', guest: false }, sets: [], trash: [], folders: [], progress: {}, starred: {}, studies: {},
  drafts: {}, favorites: [], shortcuts: {}, tests: [], matches: [], synced: emptyMarks(), ...over,
});
const remote = (x: any, over: Partial<RemoteSet> = {}): RemoteSet => ({
  id: x.id, owner_id: 'me', title: x.title, description: '', term_lang: 'en-US', def_lang: 'uz-UZ', level: null, category: null, tags: [],
  visibility: 'private', status: 'published', allow_copy: true, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-02T00:00:00Z', deleted_at: null,
  flashcards: x.cards.map((c: any, i: number) => ({ id: c.id, term: c.term, definition: c.def, example: null, position: i, status: 'active' })), ...over,
});
const synced = (x: any) => ({ ...emptyMarks(), sets: { [x.id]: setMark(x) } });

describe('mehmondan hisobga o‘tish', () => {
  test('tegilmagan namuna tashlanadi, o‘rganilgan namuna yangi UUID oladi va natijasi saqlanadi', () => {
    const seed = (n: string) => set({ id: 'seed-' + n, ownerId: 'guest', updatedAt: 1_700_000_000_000, cards: [{ id: n + '-card', term: 't', def: 'd' }] });
    const out = adopt(state({ sets: [seed('a'), seed('b')], progress: { 'b-card': { box: 2, next: 0, right: 1, wrong: 0 } }, favorites: ['seed-a', 'seed-b'] }), 'me', 'Men', id);
    assert.equal(out.sets!.length, 1);
    const kept = out.sets![0];
    assert.ok(isUuid(kept.id) && isUuid(kept.cards[0].id));
    assert.equal(kept.ownerId, 'me');
    assert.equal(out.progress![kept.cards[0].id].box, 2);
    assert.deepEqual(out.favorites, [kept.id]);
  });
});

describe('to‘plamlarni sinxronlash', () => {
  test('o‘zgarmagan to‘plam qayta yuborilmaydi, butunlay o‘chirilgani o‘chiriladi', () => {
    const x = set();
    assert.equal(planSets(state({ sets: [x] })).save.length, 1);
    assert.deepEqual(planSets(state({ sets: [x], synced: synced(x) })), { save: [], purge: [] });
    assert.deepEqual(planSets(state({ synced: synced(x) })).purge, [x.id]);
    assert.equal(planSets(state({ trash: [{ set: x, deletedAt: 1 }], synced: synced(x) })).save[0].deleted, true);
  });
  test('shu qurilmada o‘chirilgan to‘plam qayta tiklanmaydi', () => {
    const x = set();
    assert.equal(mergeSets(state({ synced: synced(x) }), [remote(x)], id).sets!.length, 0);
  });
  test('boshqa qurilmada o‘chirilgani bu yerdan ham ketadi', () => {
    const x = set();
    assert.equal(mergeSets(state({ sets: [x], synced: synced(x) }), [], id).sets!.length, 0);
  });
  test('faqat bazada o‘zgargani olinadi, rasm qurilmada qoladi', () => {
    const x = set();
    x.cards[0].image = 'data:x';
    const out = mergeSets(state({ sets: [x], synced: synced(x) }), [remote(x, { title: 'Yangi' })], id);
    assert.equal(out.sets![0].title, 'Yangi');
    assert.equal(out.sets![0].cards[0].image, 'data:x');
  });
  test('ikki tomonda o‘zgarsa, ikkalasi ham saqlanadi', () => {
    const x = set();
    const out = mergeSets(state({ sets: [{ ...x, title: 'Bu yerda' }], synced: synced(x) }), [remote(x, { title: 'U yerda' })], id);
    assert.deepEqual(out.sets!.map((s) => s.title), ['Bu yerda', 'U yerda (conflict)']);
    assert.notEqual(out.sets![1].cards[0].id, x.cards[0].id);
  });
  test('o‘chirilgan papka qaytmaydi', () => {
    const f = { id: id(), name: 'A' };
    const first = mergeFolders(state(), [f]);
    assert.equal(first.folders!.length, 1);
    assert.equal(mergeFolders(state({ synced: first.synced }), [f]).folders!.length, 0);
  });
});

describe('natijalar tarixi', () => {
  test('boshqa qurilmadagi test va Match qo‘shiladi, takrorlanmaydi, so‘nggi foiz tiklanadi', () => {
    const x = set();
    const row = (mode: string, over: object = {}) => ({ id: id(), set_id: x.id, mode, score: 8, max_score: 10, correct: 8, wrong: 2, duration_ms: 9000, pairs: 6, status: 'ok', completed_at: '2026-01-01T00:00:00Z', ...over });
    const rows = [row('test'), row('match'), row('test', { status: 'rejected' })];
    const first = mergeAttempts(state({ sets: [x] }), rows);
    assert.equal(first.tests!.length, 1);
    assert.equal(first.matches!.length, 1);
    assert.equal(first.sets![0].lastTest, 80);
    const again = mergeAttempts(state({ ...first }), rows);
    assert.equal(again.tests!.length + again.matches!.length, 2);
  });
});

describe('rasmlar', () => {
  const img = 'data:image/jpeg;base64,QUJD';
  const withImage = () => {
    const x = set({ cover: img });
    x.cards[0].image = img;
    return x;
  };
  const asRemote = (x: any) => {
    const p: any = payload(x);
    return remote(x, { cover_path: p.cover_path, flashcards: p.cards.map((c: any, i: number) => ({ ...c, position: i, status: 'active' })) });
  };

  test('rasmsiz to‘plamning yuborish ko‘rinishi o‘zgarmagan', () => {
    const p: any = payload(set());
    assert.ok(!('cover_path' in p) && !('image_path' in p.cards[0]));
  });
  test('boshqa qurilmaga yuklab olingan rasm bilan tushadi va izi bir xil', () => {
    const x = withImage();
    const media = new Map([[mediaPath(x, img)!, img]]);
    const there = fromRemote(asRemote(x), 'Men', undefined, media);
    assert.equal(there.cover, img);
    assert.equal(there.cards[0].image, img);
    assert.equal(setMark(there), setMark(x));
  });
  test('boshqa qurilmada o‘chirilgan rasm bu yerdan ham ketadi', () => {
    const x = withImage();
    const out = mergeSets(state({ sets: [x], synced: synced(x) }), [remote(x)], id);
    assert.equal(out.sets![0].cards[0].image, undefined);
    assert.equal(out.sets![0].cover, undefined);
  });
  test('hali yuborilmagan mahalliy rasm yo‘qolmaydi', () => {
    const x = withImage();
    // eski holat: bazada ham, saqlangan izda ham rasm yo‘q
    const before = { ...x, cover: undefined, cards: [{ ...x.cards[0], image: undefined }] };
    const unchanged = mergeSets(state({ sets: [x], synced: synced(before) }), [remote(x)], id);
    assert.equal(unchanged.sets![0].cards[0].image, img);
    const edited = mergeSets(state({ sets: [x], synced: synced(before) }), [remote(x, { title: 'U yerda' })], id);
    assert.equal(edited.sets!.find((s) => s.id === x.id)!.cards[0].image, img);
  });
  test('rasmi yuklanmagan to‘plam o‘zgartirilmaydi va o‘chirilgan deb hisoblanmaydi', () => {
    const x = set();
    const out = mergeSets(state({ sets: [x], synced: synced(x) }), [remote(x, { title: 'Yangi' })], id, 0, new Map(), new Set([x.id]));
    assert.equal(out.sets![0].title, x.title);
  });
});

test('allRows: 1000 tadan ortiq qator toliq yuklanadi', async () => {
  const rows = Array.from({ length: 2500 }, (_, i) => i);
  assert.deepEqual(await allRows(async (a, b) => ({ data: rows.slice(a, b + 1), error: null })), rows);
  await assert.rejects(allRows(async () => ({ data: null, error: new Error('x') })));
});

test('hasUnsynced: yuborilmagan toplam bor, belgisi saqlangach yoq', () => {
  const x = set();
  const s = state({ sets: [x], synced: emptyMarks(), shortcuts: {}, favorites: [], studies: {}, starred: {}, tests: [], matches: [], progress: {}, folders: [], trash: [] });
  assert.equal(hasUnsynced(s), true);
  assert.equal(hasUnsynced(state({ ...s, sets: [], synced: emptyMarks() })), false);
});
