/**
 * Baza xavfsizligi testlari. Haqiqiy PostgreSQL (PGlite) ustida migratsiyalar qo'llanadi va
 * so'rovlar mehmon / foydalanuvchi / admin nomidan yuboriladi.
 */
import { PGlite, type Transaction } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, describe, test } from 'node:test';
import { fromRemote, localMedia, payload, setMark } from '../src/lib/sync.ts';

const db = new PGlite();
const root = new URL('../', import.meta.url);

type Q = Transaction;
/** `user` nomidan so'rov (null = mehmon). Xato bo'lsa hammasi bekor qilinadi. */
function as<T>(user: string | null, fn: (q: Q) => Promise<T>, aal = 'aal1'): Promise<T> {
  return db.transaction(async (q) => {
    await q.query(`select set_config('request.jwt.claims', $1, true)`, [user ? JSON.stringify({ sub: user, aal }) : '']);
    await q.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
    return fn(q);
  }) as Promise<T>;
}
const rows = async (user: string | null, sql: string, params: unknown[] = [], aal?: string) =>
  as(user, async (q) => (await q.query<Record<string, any>>(sql, params)).rows, aal);
const count = async (user: string | null, sql: string, params: unknown[] = []) => (await rows(user, sql, params)).length;
const run = (user: string | null, sql: string, params: unknown[] = [], aal?: string) =>
  as(user, async (q) => (await q.query(sql, params)).affectedRows ?? 0, aal);
/** So'rov ruxsat xatosi bilan rad etilishi yoki hech narsani o'zgartirmasligi kerak */
async function denied(p: Promise<number>) {
  try {
    assert.equal(await p, 0, 'amal bajarilib ketdi');
  } catch (e) {
    if (e instanceof assert.AssertionError) throw e;
    assert.match(String((e as Error).message), /permission denied|row-level security/, 'ruxsatdan boshqa xato');
  }
}
const root_ = async (sql: string, params: unknown[] = []) => (await db.query<Record<string, any>>(sql, params)).rows;

let ali = '', vali = '', admin = '';
const id = () => crypto.randomUUID();
const user = async (email: string, meta: object = {}) =>
  (await root_(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [email, meta]))[0].id as string;

async function makeSet(owner: string, over: Record<string, unknown> = {}) {
  const set = {
    id: id(),
    title: 'To‘plam',
    cards: [
      { id: id(), term: 'apple', definition: 'olma' },
      { id: id(), term: 'door', definition: 'eshik' },
    ],
    ...over,
  };
  await rows(owner, `select public.save_study_set($1::jsonb)`, [JSON.stringify(set)]);
  return { id: set.id as string, cards: set.cards.map((c: any) => c.id as string) };
}

before(async () => {
  await db.exec(readFileSync(new URL('tests/db/supabase-shim.sql', root), 'utf8'));
  for (const f of readdirSync(new URL('supabase/migrations/', root)).sort()) {
    await db.exec(readFileSync(new URL('supabase/migrations/' + f, root), 'utf8'));
  }
  ali = await user('ali@example.com', { full_name: 'Ali Valiyev', role: 'admin', requested_role: 'admin' });
  vali = await user('vali@example.com', { username: 'Vali!', requested_role: 'teacher' });
  admin = await user('boss@example.com');
  await root_(`insert into public.user_roles (user_id, role) values ($1, 'admin')`, [admin]);
});

describe('hisob va rollar', () => {
  test('yangi foydalanuvchi: profil va o‘quvchi roli; admin roli metadata bilan olinmaydi', async () => {
    const roles = await root_(`select role, status from public.user_roles where user_id = $1 order by role`, [ali]);
    assert.deepEqual(roles, [{ role: 'student', status: 'active' }]);
    assert.equal((await root_(`select username from public.profiles where id = $1`, [ali]))[0].username, 'ali');
  });
  test('o‘qituvchi so‘rovi tasdiq kutadi va huquq bermaydi (kodsiz ham)', async () => {
    const t = await root_(`select status from public.user_roles where user_id = $1 and role = 'teacher'`, [vali]);
    assert.equal(t[0].status, 'pending');
    assert.equal((await rows(vali, `select public.has_permission('classes.manage') as ok`, [], 'aal2'))[0].ok, false);
  });
  test('foydalanuvchi nomi tozalanadi va takrorlanmaydi', async () => {
    assert.equal((await root_(`select username from public.profiles where id = $1`, [vali]))[0].username, 'vali');
    const second = await user('vali@other.com');
    assert.match((await root_(`select username from public.profiles where id = $1`, [second]))[0].username, /^vali_[a-f0-9]{5}$/);
  });
  test('o‘ziga rol bera olmaydi, himoyalangan ustunlarni o‘zgartira olmaydi', async () => {
    await denied(run(ali, `insert into public.user_roles (user_id, role) values ($1, 'admin')`, [ali]));
    await denied(run(ali, `update public.user_roles set role = 'admin' where user_id = $1`, [ali]));
    await assert.rejects(run(ali, `update public.profiles set suspended_at = now() where id = $1`, [ali]), /permission denied/);
    assert.equal(await run(ali, `update public.profiles set bio = 'salom' where id = $1`, [ali]), 1);
    await denied(run(ali, `update public.profiles set bio = 'x' where id = $1`, [vali]));
  });
  test('begona profil ko‘rinmaydi (ism va email maxfiy)', async () => {
    assert.equal(await count(vali, `select * from public.profiles where id = $1`, [ali]), 0);
    await assert.rejects(rows(null, `select * from public.profiles`).then((r) => (r.length ? r : Promise.reject(new Error('empty')))), /empty|denied/);
  });
  test('admin huquqi rol bilan beriladi; oddiy foydalanuvchida yo‘q; admin rolini admin ham bera olmaydi', async () => {
    assert.equal((await rows(admin, `select public.is_admin() as ok`))[0].ok, true);
    assert.equal((await rows(ali, `select public.is_admin() as ok`, [], 'aal2'))[0].ok, false);
    assert.equal((await rows(admin, `select public.is_admin() as ok`, [], 'aal2'))[0].ok, true);
    assert.equal(await run(admin, `update public.user_roles set status = 'active' where user_id = $1 and role = 'teacher'`, [vali], 'aal2'), 1);
    await denied(run(admin, `insert into public.user_roles (user_id, role) values ($1, 'admin')`, [ali], 'aal2'));
    assert.ok((await root_(`select * from public.audit_logs where action = 'role.update'`)).length >= 1);
    assert.equal(await count(ali, `select * from public.audit_logs`), 0);
  });
});

describe('shaxsiy to‘plam begonaga ko‘rinmaydi (qabul sharti)', () => {
  test('boshqa foydalanuvchi va mehmon hech narsasini o‘qiy olmaydi va o‘zgartira olmaydi', async () => {
    const s = await makeSet(ali);
    for (const who of [vali, null]) {
      assert.equal(await count(who, `select * from public.study_sets where id = $1`, [s.id]), 0);
      assert.equal(await count(who, `select * from public.flashcards where set_id = $1`, [s.id]), 0);
      assert.equal(await count(who, `select * from public.study_set_versions where set_id = $1`, [s.id]), 0);
      assert.equal(await count(who, `select * from public.version_cards where card_id = any($1)`, [s.cards]), 0);
    }
    await denied(run(vali, `update public.study_sets set title = 'x' where id = $1`, [s.id]));
    await denied(run(vali, `delete from public.study_sets where id = $1`, [s.id]));
    await denied(run(vali, `update public.flashcards set term = 'x' where set_id = $1`, [s.id]));
    await denied(run(vali, `insert into public.flashcards (set_id, term) values ($1, 'x')`, [s.id]));
    await denied(run(vali, `insert into public.user_card_progress (user_id, card_id) values ($1, $2)`, [vali, s.cards[0]]));
    await denied(run(vali, `insert into public.user_sets (user_id, set_id) values ($1, $2)`, [vali, s.id]));
    await denied(run(vali, `insert into public.study_set_shares (set_id, user_id, can_edit) values ($1, $2, true)`, [s.id, vali]));
    await assert.rejects(rows(vali, `select public.copy_set($1)`, [s.id]), /not allowed/);
    await assert.rejects(rows(vali, `select public.snapshot_set($1)`, [s.id]), /not allowed/);
    await assert.rejects(rows(vali, `select public.save_study_set($1::jsonb)`, [JSON.stringify({ id: s.id, title: 'x', cards: [] })]));
    assert.equal((await root_(`select title from public.study_sets where id = $1`, [s.id]))[0].title, 'To‘plam');
  });
  test('ommaviy: mehmon ko‘radi; qoralama, arxiv va o‘chirilgan ko‘rinmaydi', async () => {
    const s = await makeSet(ali, { visibility: 'public' });
    assert.equal(await count(null, `select * from public.study_sets where id = $1`, [s.id]), 1);
    assert.equal(await count(null, `select * from public.flashcards where set_id = $1`, [s.id]), 2);
    const creator = await rows(null, `select * from public.creators where id = $1`, [ali]);
    assert.deepEqual(Object.keys(creator[0]).sort(), ['avatar_path', 'id', 'photo', 'username']);
    for (const status of ['draft', 'archived', 'deleted']) {
      await run(ali, `update public.study_sets set status = $2 where id = $1`, [s.id, status]);
      assert.equal(await count(null, `select * from public.study_sets where id = $1`, [s.id]), 0, status);
      assert.equal(await count(vali, `select * from public.flashcards where set_id = $1`, [s.id]), 0, status);
    }
    assert.ok((await root_(`select deleted_at from public.study_sets where id = $1`, [s.id]))[0].deleted_at);
  });
});

describe('ulashish ruxsatlari', () => {
  test('ko‘rish ruxsati tahrir bermaydi; tahrirlovchi egalik va ko‘rinishni o‘zgartira olmaydi', async () => {
    const s = await makeSet(ali);
    await run(ali, `insert into public.study_set_shares (set_id, user_id) values ($1, $2)`, [s.id, vali]);
    assert.equal(await count(vali, `select * from public.flashcards where set_id = $1`, [s.id]), 2);
    await denied(run(vali, `update public.flashcards set term = 'x' where set_id = $1`, [s.id]));
    await assert.rejects(rows(vali, `select public.copy_set($1)`, [s.id]), /not allowed/);

    await run(ali, `update public.study_set_shares set can_edit = true, can_copy = true where set_id = $1`, [s.id]);
    assert.equal(await run(vali, `update public.flashcards set term = 'pear' where id = $1`, [s.cards[0]]), 1);
    await assert.rejects(run(vali, `update public.study_sets set visibility = 'public' where id = $1`, [s.id]), /visibility/);
    await assert.rejects(run(vali, `update public.study_sets set owner_id = $2 where id = $1`, [s.id, vali]), /ownership/);
    await assert.rejects(run(vali, `update public.study_sets set status = 'deleted' where id = $1`, [s.id]), /owner/);
    const copy = (await rows(vali, `select public.copy_set($1) as id`, [s.id]))[0].id;
    assert.equal(await count(vali, `select * from public.flashcards where set_id = $1`, [copy]), 2);
    assert.equal(await count(ali, `select * from public.study_sets where id = $1`, [copy]), 0);
  });
  test('holat va nusxa ruxsati boshqaruvchiga, matn tahrirlovchiga', async () => {
    const s = await makeSet(ali);
    await run(ali, `insert into public.study_set_shares (set_id, user_id, can_edit) values ($1, $2, true)`, [s.id, vali]);
    assert.equal(await run(vali, `update public.study_sets set title = 'tahrir' where id = $1`, [s.id]), 1);
    await assert.rejects(run(vali, `update public.study_sets set status = 'archived' where id = $1`, [s.id]), /status/);
    await assert.rejects(run(vali, `update public.study_sets set allow_copy = false where id = $1`, [s.id]), /copying/);
    await run(ali, `update public.study_set_shares set can_edit = false, can_manage = true where set_id = $1`, [s.id]);
    await assert.rejects(run(vali, `update public.study_sets set title = 'boshqa' where id = $1`, [s.id]), /edit this set/);
    assert.equal(await run(vali, `update public.study_sets set visibility = 'public' where id = $1`, [s.id]), 1);
    assert.equal(await run(ali, `update public.study_sets set version = 99, created_at = now() - interval '1 year' where id = $1`, [s.id]), 1);
    const row = (await root_(`select version, created_at > now() - interval '1 day' as recent from public.study_sets where id = $1`, [s.id]))[0];
    assert.deepEqual(row, { version: 1, recent: true });
  });
  test('boshqaruvchi tahrir yoki boshqaruv huquqini tarqata olmaydi', async () => {
    const s = await makeSet(ali);
    const third = await user('third@example.com');
    await run(ali, `insert into public.study_set_shares (set_id, user_id, can_manage) values ($1, $2, true)`, [s.id, vali]);
    await denied(run(vali, `insert into public.study_set_shares (set_id, user_id, can_edit) values ($1, $2, true)`, [s.id, third]));
    await denied(run(vali, `update public.study_set_shares set can_edit = true where set_id = $1 and user_id = $2`, [s.id, vali]));
    assert.equal(await run(vali, `insert into public.study_set_shares (set_id, user_id) values ($1, $2)`, [s.id, third]), 1);
  });
  test('egalikni faqat egasi o‘tkazadi', async () => {
    const s = await makeSet(ali);
    await assert.rejects(rows(vali, `select public.transfer_set($1, 'vali')`, [s.id]), /not allowed/);
    await rows(ali, `select public.transfer_set($1, 'vali')`, [s.id]);
    assert.equal(await count(ali, `select * from public.study_sets where id = $1`, [s.id]), 0);
    assert.equal(await count(vali, `select * from public.study_sets where id = $1`, [s.id]), 1);
  });
});

describe('saqlash va versiyalar', () => {
  test('har saqlashda versiya; olib tashlangan karta yumshoq o‘chadi; begona kartani egallab bo‘lmaydi', async () => {
    const s = await makeSet(ali);
    const v = await rows(ali, `select public.save_study_set($1::jsonb) as v`, [JSON.stringify({ id: s.id, title: 'Yangi', cards: [{ id: s.cards[0], term: 'apple', definition: 'olma' }] })]);
    assert.equal(v[0].v, 2);
    assert.equal((await root_(`select status from public.flashcards where id = $1`, [s.cards[1]]))[0].status, 'deleted');
    const old = await rows(ali, `select c.term from public.version_cards c join public.study_set_versions v on v.id = c.version_id where v.set_id = $1 and v.version = 1 order by c.position`, [s.id]);
    assert.deepEqual(old.map((r) => r.term), ['apple', 'door']);

    const other = await makeSet(vali);
    await assert.rejects(rows(ali, `select public.save_study_set($1::jsonb)`, [JSON.stringify({ id: s.id, title: 'x', cards: [{ id: other.cards[0], term: 'hijack', definition: 'x' }] })]));
    assert.equal((await root_(`select term, set_id from public.flashcards where id = $1`, [other.cards[0]]))[0].set_id, other.id);
    assert.equal((await root_(`select title from public.study_sets where id = $1`, [s.id]))[0].title, 'Yangi', 'xatoda hech narsa o‘zgarmaydi');
  });
});

describe('natijalar', () => {
  const submit = (who: string | null, args: unknown[]) => rows(who, `select public.submit_attempt($1,$2,$3,$4,$5,$6,$7,$8,$9) as v`, args);
  test('takror yuborish bir marta yoziladi, imkonsiz natija rad, shubhalisi belgilanadi', async () => {
    const s = await makeSet(ali);
    const a = id();
    assert.equal((await submit(ali, [a, s.id, 'test', 3, 4, 2, 0, 20000, null]))[0].v, 'ok');
    await submit(ali, [a, s.id, 'test', 3, 4, 2, 0, 20000, null]);
    assert.equal(await count(ali, `select * from public.study_attempts where id = $1`, [a]), 1);
    await assert.rejects(submit(ali, [id(), s.id, 'test', 9, 4, 2, 0, 20000, null]), /invalid/);
    assert.equal((await submit(ali, [id(), s.id, 'match', 6, 6, 6, 0, 900, 6]))[0].v, 'suspicious');
  });
  test('ko‘ra olmaydigan to‘plamga, mehmon nomidan yoki to‘g‘ridan-to‘g‘ri yozib bo‘lmaydi', async () => {
    const s = await makeSet(ali);
    await assert.rejects(submit(vali, [id(), s.id, 'test', 1, 1, 1, 0, 5000, null]), /not allowed/);
    await assert.rejects(submit(null, [id(), s.id, 'test', 1, 1, 1, 0, 5000, null]), /denied/);
    await denied(run(ali, `insert into public.study_attempts (id, user_id, set_id, mode, score, max_score, correct, wrong, duration_ms, completed_at) values ($1,$2,$3,'test',1,1,1,0,1,now())`, [id(), ali, s.id]));
  });
  test('bir daqiqada 30 tadan ko‘p natija qabul qilinmaydi', async () => {
    const fast = await user('fast@example.com');
    const s = await makeSet(fast);
    for (let i = 0; i < 30; i++) await submit(fast, [id(), s.id, 'learn', 1, 1, 1, 0, 5000, null]);
    await assert.rejects(submit(fast, [id(), s.id, 'learn', 1, 1, 1, 0, 5000, null]), /too many/);
  });
  test('progress va papkalar faqat o‘ziniki', async () => {
    const s = await makeSet(ali, { visibility: 'public' });
    assert.equal(await run(vali, `insert into public.user_card_progress (user_id, card_id, wrong_count) values ($1, $2, 3)`, [vali, s.cards[0]]), 1);
    assert.equal(await count(ali, `select * from public.user_card_progress where user_id = $1`, [vali]), 0);
    await denied(run(ali, `insert into public.user_card_progress (user_id, card_id) values ($1, $2)`, [vali, s.cards[1]]));
    const folder = (await rows(ali, `insert into public.folders (user_id, name) values ($1, 'A') returning id`, [ali]))[0].id;
    assert.equal(await count(vali, `select * from public.folders`), 0);
    await denied(run(vali, `insert into public.user_sets (user_id, set_id, folder_id) values ($1, $2, $3)`, [vali, s.id, folder]));
    await denied(run(vali, `insert into public.folder_shortcuts (folder_id, set_id) values ($1, $2)`, [folder, s.id]));
  });
});

describe('nazorat va hisobni o‘chirish', () => {
  test('to‘xtatilgan foydalanuvchi yoza olmaydi; to‘xtatishni faqat admin qiladi', async () => {
    const bad = await user('spam@example.com');
    await assert.rejects(rows(vali, `select public.admin_set_suspended($1, true)`, [bad]), /not allowed/);
    await rows(admin, `select public.admin_set_suspended($1, true)`, [bad], 'aal2');
    await assert.rejects(makeSet(bad));
  });
  test('shikoyat: o‘zi va admin ko‘radi', async () => {
    const s = await makeSet(ali, { visibility: 'public' });
    await run(vali, `insert into public.moderation_reports (reporter_id, set_id, type) values ($1, $2, 'spam')`, [vali, s.id]);
    assert.equal(await count(ali, `select * from public.moderation_reports`), 0);
    assert.equal((await rows(admin, `select * from public.moderation_reports`, [], 'aal2')).length, 1);
  });
  test('30 kundan keyin hisob o‘chadi: ommaviy to‘plam tanlovga qarab qoladi', async () => {
    const keep = await user('keep@example.com');
    const drop = await user('drop@example.com');
    const kept = await makeSet(keep, { visibility: 'public' });
    const keptPrivate = await makeSet(keep);
    const dropped = await makeSet(drop, { visibility: 'public' });
    await rows(keep, `select public.request_account_deletion(false)`);
    await rows(drop, `select public.request_account_deletion(true)`);
    await assert.rejects(makeSet(keep), 'o‘chirish kutilayotgan hisob yozmaydi');
    await assert.rejects(rows(keep, `select public.purge_expired()`), /denied/);
    await root_(`select public.purge_expired()`);
    assert.equal((await root_(`select * from public.profiles where id in ($1, $2)`, [keep, drop])).length, 2, '30 kun o‘tmagan');
    await root_(`update public.profiles set deletion_requested_at = now() - interval '31 days' where id in ($1, $2)`, [keep, drop]);
    await root_(`select public.purge_expired()`);
    assert.equal((await root_(`select * from auth.users where id in ($1, $2)`, [keep, drop])).length, 0);
    assert.deepEqual((await root_(`select owner_id from public.study_sets where id = $1`, [kept.id])), [{ owner_id: null }]);
    assert.equal((await root_(`select * from public.study_sets where id in ($1, $2)`, [keptPrivate.id, dropped.id])).length, 0);
    assert.equal(await count(null, `select * from public.study_sets where id = $1`, [kept.id]), 1);
  });
});

describe('fayl ombori', () => {
  test('shaxsiy to‘plam rasmi begonaga ko‘rinmaydi va begona papkaga yozib bo‘lmaydi', async () => {
    const s = await makeSet(ali);
    const path = `${ali}/${s.id}/cover.jpg`;
    assert.equal(await run(ali, `insert into storage.objects (bucket_id, name) values ('set-media', $1)`, [path]), 1);
    assert.equal(await count(ali, `select * from storage.objects where name = $1`, [path]), 1);
    assert.equal(await count(vali, `select * from storage.objects where name = $1`, [path]), 0);
    assert.equal(await count(null, `select * from storage.objects where name = $1`, [path]), 0);
    await denied(run(vali, `insert into storage.objects (bucket_id, name) values ('set-media', $1)`, [`${ali}/${s.id}/x.jpg`]));
    await denied(run(vali, `insert into storage.objects (bucket_id, name) values ('set-media', $1)`, [`${vali}/${s.id}/x.jpg`]));
    await run(ali, `update public.study_sets set visibility = 'public' where id = $1`, [s.id]);
    assert.equal(await count(null, `select * from storage.objects where name = $1`, [path]), 1);
  });
});

describe('dastur yuboradigan ko‘rinish bazaga mos', () => {
  test('saqlash, qayta o‘qish, o‘chirish, tiklash va butunlay o‘chirish', async () => {
    const x: any = {
      id: id(), title: 'Sinx', description: '', isPublic: false, termLang: 'en-US', defLang: 'uz-UZ', level: 'a1', tags: ['x'],
      cards: [{ id: id(), term: 'apple', def: 'olma', example: 'an apple', image: 'data:image/jpeg;base64,QUJD' }, { id: id(), term: 'door', def: 'eshik' }],
    };
    x.ownerId = ali;
    const media = new Map(localMedia(x));
    const save = () => rows(ali, `select public.save_study_set($1::jsonb)`, [JSON.stringify(payload(x))]);
    const read = async () => {
      const [r] = await rows(ali, `select * from public.study_sets where id = $1`, [x.id]);
      const flashcards = await rows(ali, `select * from public.flashcards where set_id = $1`, [x.id]);
      return fromRemote({ ...r, flashcards } as any, 'Ali', undefined, media);
    };
    await save();
    assert.equal(setMark(await read()), setMark(x));
    assert.equal(await run(ali, `update public.study_sets set status = 'deleted' where id = $1`, [x.id]), 1);
    await save();
    assert.equal(setMark(await read()), setMark(x));
    await run(ali, `update public.study_sets set status = 'deleted' where id = $1`, [x.id]);
    assert.equal(await run(ali, `delete from public.study_sets where id = $1`, [x.id]), 1);
  });
});

describe('jonli baza uchun tekshiruv skripti', () => {
  const script = () => db.exec(readFileSync(new URL('supabase/checks/rls.sql', root), 'utf8'));
  test('to‘g‘ri sxemada muammo topmaydi va hech narsa qoldirmaydi', async () => {
    const before = (await root_(`select count(*)::int as n from auth.users`))[0].n;
    await assert.rejects(script(), /NATIJA: \d+ ta tekshiruv\. HAMMASI TO'G'RI/);
    assert.equal((await root_(`select count(*)::int as n from auth.users`))[0].n, before);
  });
  test('himoya buzilsa buni sezadi', async () => {
    await db.exec(`alter table public.flashcards disable row level security`);
    try {
      await assert.rejects(script(), /MUAMMO:.*flashcards/);
    } finally {
      await db.exec(`alter table public.flashcards enable row level security`);
    }
  });
});

describe('2 bosqichli tekshiruv olib tashlangan', () => {
  test('omil yozuvi bo‘lsa ham foydalanuvchi o‘z ma’lumoti bilan ishlaydi, boshqalar baribir ko‘rmaydi', async () => {
    const who = await user('mfa@example.com');
    const s = await makeSet(who);
    await root_(`insert into auth.mfa_factors (user_id, status) values ($1, 'verified')`, [who]);
    assert.equal(await count(who, `select * from public.study_sets where id = $1`, [s.id]), 1);
    assert.equal(await count(vali, `select * from public.study_sets where id = $1`, [s.id]), 0);
  });
});

describe('moderatsiya', () => {
  test('bloklangan to‘plamni egasi qayta ommaviy qila olmaydi; bloklashni faqat admin qiladi', async () => {
    const s = await makeSet(ali, { visibility: 'public' });
    await assert.rejects(run(ali, `update public.study_sets set blocked_at = now() where id = $1`, [s.id]), /administrator/);
    assert.equal(await run(admin, `update public.study_sets set blocked_at = now() where id = $1`, [s.id], 'aal2'), 1);
    assert.equal(await count(vali, `select * from public.study_sets where id = $1`, [s.id]), 0);
    await run(ali, `update public.study_sets set visibility = 'public' where id = $1`, [s.id]);
    assert.equal((await root_(`select visibility from public.study_sets where id = $1`, [s.id]))[0].visibility, 'private');
    await assert.rejects(run(ali, `update public.study_sets set blocked_at = null where id = $1`, [s.id]), /administrator/);
    await run(admin, `update public.study_sets set blocked_at = null where id = $1`, [s.id], 'aal2');
    await run(ali, `update public.study_sets set visibility = 'public' where id = $1`, [s.id]);
    assert.equal(await count(vali, `select * from public.study_sets where id = $1`, [s.id]), 1);
    // admin endi kodsiz ham foydalanuvchilarni ko'radi
    assert.equal(await count(admin, `select * from public.profiles where id = $1`, [ali]), 1);
  });
});

describe('foydalanuvchi nomi bilan ulashish', () => {
  test('faqat egasi ulashadi; qabul qiluvchi ko‘radi, boshqalar ko‘rmaydi; olib tashlansa yopiladi', async () => {
    const owner = await user('sh-owner@example.com', { username: 'sh_owner' });
    const friend = await user('sh-friend@example.com', { username: 'sh_friend' });
    const other = await user('sh-other@example.com', { username: 'sh_other' });
    const s = await makeSet(owner);
    const share = (who: string, name: string, copy = false) => rows(who, `select public.share_set($1, $2, $3)`, [s.id, name, copy]);
    const sees = (who: string) => count(who, `select * from public.study_sets where id = $1`, [s.id]);
    await assert.rejects(share(other, 'sh_other'), /not allowed/);
    await share(owner, 'yoq_odam');
    await share(owner, '@SH_Friend');
    assert.equal(await sees(friend), 1);
    assert.equal(await sees(other), 0);
    assert.equal(await sees(null as any), 0);
    assert.deepEqual((await rows(owner, `select username, can_copy from public.set_shares($1)`, [s.id])), [{ username: 'sh_friend', can_copy: false }]);
    assert.equal(await count(other, `select * from public.set_shares($1)`, [s.id]), 0);
    assert.deepEqual(await rows(friend, `select owner_username, can_copy from public.shared_with_me()`), [{ owner_username: 'sh_owner', can_copy: false }]);
    await assert.rejects(rows(friend, `select public.copy_set($1)`, [s.id]), /not allowed/);
    await assert.rejects(share(friend, 'sh_other'), /not allowed/);
    await denied(run(friend, `update public.study_sets set title = 'x' where id = $1`, [s.id]));
    await share(owner, 'sh_friend', true);
    await rows(friend, `select public.copy_set($1)`, [s.id]);
    assert.equal(await run(owner, `delete from public.study_set_shares where set_id = $1 and user_id = $2`, [s.id, friend]), 1);
    assert.equal(await sees(friend), 0);
  });
});

describe('Beginner to‘plamlar skripti', () => {
  test('10 ta to‘plam, har birida 50 ta bo‘sh bo‘lmagan juft, papkada; takror ishga tushirsa ko‘paymaydi', async () => {
    const who = await user('beginner@example.com');
    const sql = readFileSync(new URL('supabase/setup/beginner-sets.sql', root), 'utf8').replaceAll('EMAIL\'', 'beginner@example.com\'');
    await db.exec(sql);
    await db.exec(sql);
    const sets = await root_(`select s.id, s.title, count(c.id)::int as n, count(distinct lower(c.term))::int as terms,
      count(*) filter (where c.term = '' or c.definition = '')::int as empty
      from public.study_sets s join public.flashcards c on c.set_id = s.id where s.owner_id = $1 group by s.id, s.title`, [who]);
    assert.equal(sets.length, 10);
    for (const s of sets) assert.deepEqual([s.title, s.n, s.terms, s.empty], [s.title, 50, 50, 0]);
    assert.equal(await count(who, `select * from public.folders where name = 'Beginner Vocabulary'`), 1);
    assert.equal(await count(who, `select * from public.user_sets where folder_id is not null`), 10);
    assert.equal(await count(vali, `select * from public.study_sets where owner_id = $1`, [who]), 0);
    assert.equal(await count(vali, 'select * from public.study_sets where owner_id = $1', [who]), 0);
    await db.exec(readFileSync(new URL('supabase/setup/beginner-public.sql', root), 'utf8').replaceAll("EMAIL'", "beginner@example.com'"));
    assert.equal(await count(null as any, 'select * from public.study_sets where owner_id = $1', [who]), 10);
    assert.equal(await count(null as any, 'select c.* from public.flashcards c join public.study_sets s on s.id = c.set_id where s.owner_id = $1', [who]), 500);
    assert.equal(await count(null as any, 'select * from public.creators where id = $1', [who]), 1);
    const dup = await root_(`select lower(term) as t from public.flashcards c join public.study_sets s on s.id = c.set_id where s.owner_id = $1 group by 1 having count(*) > 1`, [who]);
    console.log('to‘plamlar orasida takror so‘zlar:', dup.map((d) => d.t).join(', ') || 'yo‘q');
  });

  test('Common verbs 2-qism: 50 ta yangi fe’l, 1-qism egasi, papkasi va ko‘rinishi bilan; takror qo‘shilmaydi', async () => {
    const sql = readFileSync(new URL('supabase/setup/beginner-verbs-2.sql', root), 'utf8');
    await db.exec(sql);
    await db.exec(sql);
    const [first] = await root_(`select id, owner_id, visibility from public.study_sets where title = 'Beginner 9: Common verbs'`);
    const two = await root_(`select s.id, s.owner_id, s.visibility, count(c.id)::int as n, count(distinct lower(c.term))::int as terms,
      count(*) filter (where c.term = '' or c.definition = '')::int as empty
      from public.study_sets s join public.flashcards c on c.set_id = s.id where s.title = 'Beginner 11: Common verbs 2' group by s.id`);
    assert.equal(two.length, 1);
    assert.deepEqual([two[0].owner_id, two[0].visibility, two[0].n, two[0].terms, two[0].empty], [first.owner_id, first.visibility, 50, 50, 0]);
    const folders = await root_(`select folder_id from public.user_sets where set_id = any($1::uuid[]) order by folder_id`, [[first.id, two[0].id]]);
    assert.ok(folders[0].folder_id && folders[0].folder_id === folders[1].folder_id);
    const dup = await root_(`select lower(c.term) as t from public.flashcards c join public.study_sets s on s.id = c.set_id
      where s.owner_id = $1 group by 1 having count(*) > 1`, [first.owner_id]);
    assert.deepEqual(dup, []);
    assert.equal(await count(null as any, 'select c.* from public.flashcards c where c.set_id = $1', [two[0].id]), 50);
  });
});

describe('tashriflar', () => {
  test('har hisob o‘z tashrifini yozadi; 30 daqiqada bitta; ro‘yxatni faqat admin ko‘radi', async () => {
    const who = await user('visit@example.com');
    await rows(who, `select public.record_visit()`);
    await rows(who, `select public.record_visit()`);
    assert.equal((await root_(`select * from public.visits where user_id = $1`, [who])).length, 1);
    await root_(`update public.visits set visited_at = now() - interval '2 hours' where user_id = $1`, [who]);
    await rows(who, `select public.record_visit()`);
    const list = await rows(admin, `select * from public.admin_visitors() where user_id = $1`, [who]);
    assert.equal(Number(list[0].visits), 2);
    assert.equal(list[0].email, 'visit@example.com');
    assert.equal((await rows(admin, `select * from public.admin_user_visits($1)`, [who])).length, 2);
    await assert.rejects(rows(who, `select * from public.admin_visitors()`), /not allowed/);
    await assert.rejects(rows(who, `select * from public.admin_user_visits($1)`, [who]), /not allowed/);
    await assert.rejects(rows(who, `select * from public.visits`), /permission denied/);
    await assert.rejects(rows(null as any, `select public.record_visit()`), /permission denied/);
  });
});

describe('oldingi tashriflarni tiklash skripti', () => {
  test('ro‘yxatdan o‘tish va kirish vaqtlarini qo‘shadi, qayta ishga tushirsa takrorlamaydi', async () => {
    const who = await user('old@example.com');
    await root_(`update auth.users set created_at = now() - interval '5 days', last_sign_in_at = now() - interval '1 day' where id = $1`, [who]);
    await root_(`insert into auth.sessions (user_id, created_at) values ($1, now() - interval '3 days')`, [who]);
    const sql = readFileSync(new URL('supabase/setup/visits-backfill.sql', root), 'utf8');
    await db.exec(sql);
    await db.exec(sql);
    assert.equal((await root_(`select * from public.visits where user_id = $1`, [who])).length, 3);
  });
});

describe('muallif rasmi', () => {
  test('ommaviy muallifning rasmi ko‘rinadi, yopiq to‘plam egasi ko‘rinmaydi, email yo‘q', async () => {
    const pub = await user('ph-pub@example.com', { avatar_url: 'https://example.test/a.png' });
    const priv = await user('ph-priv@example.com', { picture: 'https://example.test/b.png' });
    await makeSet(pub, { visibility: 'public' });
    await makeSet(priv);
    const r = await rows(null as any, `select * from public.creators where id in ($1, $2)`, [pub, priv]);
    assert.equal(r.length, 1);
    assert.equal(r[0].photo, 'https://example.test/a.png');
    assert.deepEqual(Object.keys(r[0]).sort(), ['avatar_path', 'id', 'photo', 'username']);
  });
});

describe('mehmon tashriflari', () => {
  test('mehmon yozadi (30 daqiqada bitta), o‘qiy olmaydi; kirgan foydalanuvchi yozilmaydi; faqat admin ko‘radi', async () => {
    const device = id();
    const hit = (who: string | null) => rows(who as any, `select public.record_guest_visit($1, 'phone', 'uz')`, [device]);
    await hit(null);
    await hit(null);
    await hit(ali);
    assert.equal((await root_(`select * from public.guest_visits where device = $1`, [device])).length, 1);
    await root_(`update public.guest_visits set visited_at = now() - interval '2 hours' where device = $1`, [device]);
    await hit(null);
    const [g] = (await rows(admin, `select * from public.admin_guests()`)).filter((x) => x.device === device);
    assert.equal(Number(g.visits), 2);
    assert.equal(g.times.length, 2);
    await assert.rejects(rows(null as any, `select * from public.admin_guests()`), /permission denied/);
    await assert.rejects(rows(ali, `select * from public.admin_guests()`), /not allowed/);
    await assert.rejects(rows(null as any, `select * from public.guest_visits`), /permission denied/);
  });
});

describe('taklif va shikoyat', () => {
  test('foydalanuvchi yuboradi (soatiga 5 ta), o‘qiy olmaydi; faqat admin ko‘radi va yopadi', async () => {
    const who = await user('fb@example.com');
    const send = (u: string | null, text = 'salom') => rows(u as any, `select public.send_feedback('complaint', $1)`, [text]);
    await assert.rejects(send(null), /permission denied/);
    await assert.rejects(send(who, '   '), /check/);
    for (let i = 0; i < 5; i++) await send(who);
    await assert.rejects(send(who), /too many/);
    await assert.rejects(rows(who, `select * from public.feedback`), /permission denied/);
    await assert.rejects(rows(who, `select * from public.admin_feedback()`), /not allowed/);
    const mine = (await rows(admin, `select * from public.admin_feedback()`)).filter((x) => x.email === 'fb@example.com');
    assert.equal(mine.length, 5);
    await rows(admin, `select public.admin_close_feedback($1)`, [mine[0].id]);
    assert.equal((await rows(admin, `select * from public.admin_feedback()`)).filter((x) => x.email === 'fb@example.com').length, 4);
  });
});

describe('mehmon rejimi', () => {
  test('mehmon rejimidagi qurilma admin ro‘yxatida belgilanadi, faqat kirish sahifasini ko‘rgani belgilanmaydi', async () => {
    const guest = id();
    const looker = id();
    await rows(null as any, `select public.record_guest_mode($1, 'phone', 'uz')`, [guest]);
    await rows(null as any, `select public.record_guest_visit($1, 'phone', 'uz')`, [looker]);
    const list = await rows(admin, `select * from public.admin_guests()`);
    assert.equal(list.find((x) => x.device === guest)?.guest_mode, true);
    assert.equal(list.find((x) => x.device === looker)?.guest_mode, false);
    await assert.rejects(rows(null as any, `select * from public.admin_guests()`), /permission denied/);
    await assert.rejects(rows(ali, `select * from public.admin_guests()`), /not allowed/);
  });
});

describe('mehmondan hisobga', () => {
  test('keyin kirilganda tashriflar birinchi hisobga biriktiriladi; hisob o‘chsa ular ham o‘chadi', async () => {
    const device = id();
    await rows(null as any, `select public.record_guest_mode($1, 'phone', 'uz')`, [device]);
    await root_(`update public.guest_visits set visited_at = now() - interval '1 day' where device = $1`, [device]);
    await assert.rejects(rows(null as any, `select public.link_guest_device($1)`, [device]), /permission denied/);
    const who = await user('later@example.com');
    await rows(who, `select public.link_guest_device($1)`, [device]);
    const other = await user('later-other@example.com');
    await rows(other, `select public.link_guest_device($1)`, [device]);
    const g = (await rows(admin, `select * from public.admin_guests()`)).find((x) => x.device === device);
    assert.equal(g?.email, 'later@example.com');
    assert.ok(g?.registered_at > g?.first_visit);
    await root_(`delete from auth.users where id = $1`, [who]);
    assert.equal((await root_(`select * from public.guest_visits where device = $1`, [device])).length, 0);
  });
});

describe('guruh va sinf', () => {
  let boshliq = '', azo = '', begona = '';
  let toplam: { id: string; cards: string[] };
  let guruh = '', kod = '';
  const sees = (who: string | null) => count(who, `select 1 from public.study_sets where id = $1`, [toplam.id]);
  const cardsSeen = (who: string | null) => count(who, `select 1 from public.flashcards where set_id = $1`, [toplam.id]);
  const notes = (who: string) => rows(who, `select * from public.my_notifications()`);

  before(async () => {
    boshliq = await user('g-boshliq@example.com');
    azo = await user('g-azo@example.com');
    begona = await user('g-begona@example.com');
    toplam = await makeSet(boshliq);
    guruh = (await rows(boshliq, `select public.create_group('Do‘stlar', 'group') as id`))[0].id;
    kod = (await rows(boshliq, `select * from public.my_groups()`))[0].code;
  });

  test('a’zo qo‘shilgan to‘plamni ko‘radi va o‘rganadi, tahrirlay olmaydi; begona va mehmon ko‘rmaydi', async () => {
    assert.equal((await rows(azo, `select public.join_group('YOQKOD00') as id`))[0].id, null);
    assert.equal(await sees(azo), 0);
    assert.equal((await rows(azo, `select public.join_group($1) as id`, [kod.toLowerCase()]))[0].id, guruh);
    assert.equal(await sees(azo), 0);
    await rows(boshliq, `select public.add_group_set($1, $2)`, [guruh, toplam.id]);
    assert.equal(await sees(azo), 1);
    assert.equal(await cardsSeen(azo), 2);
    assert.equal((await rows(azo, `select public.can_study_set($1) as ok`, [toplam.id]))[0].ok, true);
    assert.equal((await rows(azo, `select public.can_view_set($1) as ok`, [toplam.id]))[0].ok, true);
    assert.ok((await rows(azo, `select public.group_set_owner($1) as n`, [toplam.id]))[0].n);
    assert.equal(await sees(begona), 0);
    assert.equal(await sees(null), 0);
    assert.equal(await cardsSeen(begona), 0);
    await denied(run(azo, `update public.study_sets set title = 'x' where id = $1`, [toplam.id]));
    await assert.rejects(rows(azo, `select public.copy_set($1)`, [toplam.id]), /not allowed/);
  });

  test('boshqaning to‘plamini guruhga qo‘shib bo‘lmaydi; begona guruhni ko‘rmaydi; jadvallar yopiq', async () => {
    await assert.rejects(rows(azo, `select public.add_group_set($1, $2)`, [guruh, toplam.id]), /not allowed/);
    const mine = await makeSet(begona);
    await assert.rejects(rows(begona, `select public.add_group_set($1, $2)`, [guruh, mine.id]), /not allowed/);
    assert.equal((await rows(begona, `select * from public.group_people($1)`, [guruh])).length, 0);
    assert.equal((await rows(begona, `select * from public.group_content($1)`, [guruh])).length, 0);
    const seen = await rows(azo, `select * from public.group_people($1)`, [guruh]);
    assert.equal(seen.length, 2);
    assert.ok(seen.every((x) => x.user_id === null && x.full_name === null));
    for (const table of ['study_groups', 'group_members', 'group_sets', 'notifications']) {
      await assert.rejects(rows(azo, `select * from public.${table}`), /permission denied/);
    }
    await assert.rejects(rows(null, `select * from public.my_groups()`), /permission denied/);
  });

  test('bildirishnomalar: a’zo va to‘plam haqida; o‘qilgach hisob nolga tushadi', async () => {
    assert.ok((await notes(boshliq)).some((n) => n.type === 'member' && n.group_id === guruh));
    const [n] = (await notes(azo)).filter((x) => x.type === 'set');
    assert.equal(n.set_id, toplam.id);
    assert.ok(n.set_title);
    assert.ok((await rows(azo, `select public.unread_count() as n`))[0].n >= 1);
    await rows(azo, `select public.mark_notifications_read()`);
    assert.equal((await rows(azo, `select public.unread_count() as n`))[0].n, 0);
  });

  test('chiqqan a’zo to‘plamni ko‘rmaydi; egasi chiqa olmaydi, o‘chira oladi', async () => {
    await assert.rejects(rows(boshliq, `select public.leave_group($1)`, [guruh]), /not allowed/);
    await assert.rejects(rows(azo, `select public.delete_group($1)`, [guruh]), /not allowed/);
    await rows(azo, `select public.leave_group($1)`, [guruh]);
    assert.equal(await sees(azo), 0);
    await rows(boshliq, `select public.delete_group($1)`, [guruh]);
    assert.equal((await rows(boshliq, `select * from public.my_groups()`)).length, 0);
  });

  test('sinfni faqat tasdiqlangan o‘qituvchi ochadi; o‘quvchi kodni ko‘rmaydi va to‘plam qo‘sha olmaydi', async () => {
    const ustoz = await user('g-ustoz@example.com');
    const shogird = await user('g-shogird@example.com');
    await assert.rejects(rows(ustoz, `select public.create_group('7-A', 'class')`), /not allowed/);
    await rows(ustoz, `select public.apply_teacher()`);
    await assert.rejects(rows(ustoz, `select public.create_group('7-A', 'class')`), /not allowed/);
    await root_(`update public.user_roles set status = 'active' where user_id = $1 and role = 'teacher'`, [ustoz]);
    const sinf = (await rows(ustoz, `select public.create_group('7-A', 'class') as id`))[0].id;
    const code = (await rows(ustoz, `select * from public.my_groups()`))[0].code;
    await rows(shogird, `select public.join_group($1)`, [code]);
    assert.equal((await rows(shogird, `select * from public.my_groups()`))[0].code, null);
    const own = await makeSet(shogird);
    await assert.rejects(rows(shogird, `select public.add_group_set($1, $2)`, [sinf, own.id]), /not allowed/);
    const people = await rows(ustoz, `select * from public.group_people($1)`, [sinf]);
    assert.ok(people.every((x) => x.user_id !== null));
  });

  test('ulashilganda xabar; e’lonni faqat admin yuboradi', async () => {
    const kim = await user('g-kim@example.com', { username: 'gkimxon' });
    const s = await makeSet(boshliq);
    await rows(boshliq, `select public.share_set($1, 'gkimxon', false)`, [s.id]);
    assert.equal((await notes(kim)).filter((n) => n.type === 'share' && n.set_id === s.id).length, 1);
    await assert.rejects(rows(boshliq, `select public.admin_announce('salom')`), /not allowed/);
    await rows(admin, `select public.admin_announce('Yangilik!')`);
    assert.ok((await notes(kim)).some((n) => n.type === 'announcement' && n.message === 'Yangilik!'));
  });
});

describe('push bildirishnomalar', () => {
  let a = '', b = '';
  const sub = (who: string, endpoint: string, lang = 'uz') =>
    rows(who, `select public.save_push_subscription($1, 'p256', 'auth', $2)`, [endpoint, lang]);
  const posts = async () => (await root_(`select body from net_test.calls order by id`)).map((r) => r.body);

  before(async () => {
    // pg_net o'rnida soxta funksiya: yuborilgan so'rovlarni yozib qo'yadi
    await db.exec(`create schema if not exists net; create schema if not exists net_test;
      create table if not exists net_test.calls (id serial primary key, url text, body jsonb, headers jsonb);
      create or replace function net.http_post(url text, body jsonb, headers jsonb) returns bigint language sql as
        $$ insert into net_test.calls (url, body, headers) values (url, body, headers) returning id $$;`);
    await root_(`insert into private.push_config (url, secret) values ('https://example.test/api/push', repeat('s', 40)) on conflict (id) do update set url = excluded.url, secret = excluded.secret`);
    a = await user('push-a@example.com', { username: 'pusha' });
    b = await user('push-b@example.com', { username: 'pushb' });
  });

  test('obuna: faqat kirgan foydalanuvchi; jadval yopiq; boshqa hisobga o‘tadi', async () => {
    await assert.rejects(rows(null as any, `select public.save_push_subscription('https://push.test/1', 'k', 'a', 'uz')`), /permission denied/);
    await sub(a, 'https://push.test/1');
    await assert.rejects(rows(a, `select * from public.push_subscriptions`), /permission denied/);
    await sub(b, 'https://push.test/1', 'xx');
    const r = await root_(`select user_id, lang from public.push_subscriptions where endpoint = 'https://push.test/1'`);
    assert.equal(r[0].user_id, b);
    assert.equal(r[0].lang, 'en');
    await rows(a, `select public.delete_push_subscription('https://push.test/1')`);
    assert.equal((await root_(`select 1 from public.push_subscriptions where endpoint = 'https://push.test/1'`)).length, 1);
    await rows(b, `select public.delete_push_subscription('https://push.test/1')`);
    assert.equal((await root_(`select 1 from public.push_subscriptions where endpoint = 'https://push.test/1'`)).length, 0);
    await assert.rejects(sub(a, 'http://not-https.test/1'), /check/);
  });

  test('bildirishnoma yozilganda push serverga foydalanuvchi tilida yuboriladi; obunasizga yuborilmaydi', async () => {
    await sub(a, 'https://push.test/a', 'uz');
    const before = (await posts()).length;
    const s = await makeSet(b);
    await rows(b, `select public.share_set($1, 'pusha', false)`, [s.id]);
    const sent = (await posts()).slice(before);
    assert.equal(sent.length, 1);
    const m = sent[0].messages[0];
    assert.equal(m.endpoint, 'https://push.test/a');
    assert.match(m.body, /@pushb sizga “To‘plam” to‘plamini ulashdi/);
    assert.equal(m.url, '/set?id=' + s.id);
    const h = (await root_(`select headers from net_test.calls order by id desc limit 1`))[0].headers;
    assert.equal(h.Authorization, 'Bearer ' + 's'.repeat(40));
    const n2 = (await posts()).length;
    await rows(a, `select public.share_set($1, 'pushb', false)`, [(await makeSet(a)).id]);
    assert.equal((await posts()).length, n2);
  });

  test('push_gone faqat maxfiy kalit bilan o‘chiradi', async () => {
    await assert.rejects(rows(null as any, `select public.push_gone('noto‘g‘ri', array['https://push.test/a'])`), /not allowed/);
    await rows(null as any, `select public.push_gone($1, array['https://push.test/a'])`, ['s'.repeat(40)]);
    assert.equal((await root_(`select 1 from public.push_subscriptions where endpoint = 'https://push.test/a'`)).length, 0);
  });

  test('kunlik eslatma: takrorlanadigan so‘z bo‘lsa bir marta; ilova ro‘yxatida ko‘rinmaydi', async () => {
    await sub(a, 'https://push.test/a2', 'ru');
    const s = await makeSet(a);
    await rows(a, `insert into public.user_card_progress (user_id, card_id, box, next_review, right_count) values ($1, $2, 1, now() - interval '1 hour', 1)`, [a, s.cards[0]]);
    await assert.rejects(rows(a, `select public.queue_review_reminders()`), /permission denied/);
    const before = (await posts()).length;
    await root_(`select public.queue_review_reminders()`);
    await root_(`select public.queue_review_reminders()`);
    const sent = (await posts()).slice(before);
    assert.equal(sent.length, 1);
    assert.match(sent[0].messages[0].body, /Пора повторить слова: 1/);
    assert.equal((await rows(a, `select * from public.my_notifications()`)).filter((x) => x.type === 'review').length, 0);
    assert.equal((await rows(a, `select public.unread_count() as n`))[0].n, (await rows(a, `select * from public.my_notifications()`)).filter((x) => x.unread).length);
  });
});
