/** /api/push: maxfiy kalit tekshiruvi, shifrlangan xabar jo'natilishi, eskirgan obunani bazaga aytish */
import assert from 'node:assert/strict';
import https from 'node:https';
import { createECDH, randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { POST } from '../src/app/api/push/route.ts';
import { VAPID_PUBLIC } from '../src/lib/vapid.ts';
import webpush from 'web-push';

// sinov uchun alohida kalit juftligi (haqiqiy yopiq kalit repoda yo'q)
const keys = webpush.generateVAPIDKeys();
const SECRET = 'x'.repeat(40);

const b64 = (b: Buffer) => b.toString('base64url');
const client = () => {
  const ecdh = createECDH('prime256v1');
  return { p256dh: b64(ecdh.generateKeys()), auth: b64(randomBytes(16)) };
};

/** Push xizmati o'rnida: so'rovlarni yozib oladi, manzilga qarab javob beradi */
const sent: { host: string; path: string; headers: Record<string, string>; body: Buffer }[] = [];
(https as any).request = (opts: any, cb: (res: EventEmitter & { statusCode: number }) => void) => {
  const req = new EventEmitter() as any;
  const chunks: Buffer[] = [];
  req.write = (c: Buffer) => chunks.push(Buffer.from(c));
  req.setTimeout = () => req;
  req.end = () => {
    sent.push({ host: opts.hostname ?? opts.host, path: opts.path, headers: opts.headers, body: Buffer.concat(chunks) });
    const res = new EventEmitter() as EventEmitter & { statusCode: number };
    res.statusCode = String(opts.path).includes('gone') ? 410 : 201;
    cb(res);
    res.emit('end');
  };
  return req;
};

const gone: unknown[] = [];
globalThis.fetch = (async (url: string, init: RequestInit) => {
  gone.push({ url, body: JSON.parse(String(init.body)) });
  return new Response('');
}) as typeof fetch;

const call = (auth: string | null, body: unknown) =>
  POST(new Request('https://vocaapp.test/api/push', { method: 'POST', headers: auth ? { authorization: auth } : {}, body: JSON.stringify(body) }));

test('kalitlar sozlanmagan bo‘lsa 503, noto‘g‘ri kalit bilan 401', async () => {
  delete process.env.PUSH_SECRET;
  assert.equal((await call('Bearer x', {})).status, 503);
  process.env.PUSH_SECRET = SECRET;
  process.env.VAPID_PRIVATE_KEY = keys.privateKey;
  assert.equal((await call(null, {})).status, 401);
  assert.equal((await call('Bearer boshqa', {})).status, 401);
  assert.equal(sent.length, 0);
});

test('shifrlangan xabar push xizmatiga boradi; eskirgan obuna bazaga aytiladi', async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://db.test';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
  const real = VAPID_PUBLIC;
  assert.match(real, /^[A-Za-z0-9_-]{87}$/);
  const msg = (endpoint: string) => ({ endpoint, ...client(), title: 'VocaApp', body: 'Salom', url: '/', tag: 'share' });
  const res = await call('Bearer ' + SECRET, { messages: [msg('https://push.test/ok'), msg('https://push.test/gone')] });
  assert.equal(res.status, 200);
  const r = (await res.json()) as { sent: number; gone: number };
  assert.equal(r.sent + r.gone, 2);
  assert.equal(r.gone, 1);
  const ok = sent.find((x) => x.path === '/ok')!;
  assert.equal(ok.host, 'push.test');
  assert.equal(ok.headers['Content-Encoding'], 'aes128gcm');
  assert.equal(ok.headers.TTL, 86400 as any);
  assert.match(ok.headers.Authorization, /^vapid t=.+, k=/);
  assert.ok(ok.headers.Authorization.endsWith('k=' + real));
  assert.ok(ok.body.length > 30);
  assert.ok(!ok.body.includes('Salom'), 'matn shifrlanmagan');
  assert.deepEqual(gone, [{ url: 'https://db.test/rest/v1/rpc/push_gone', body: { p_secret: SECRET, p_endpoints: ['https://push.test/gone'] } }]);
});
