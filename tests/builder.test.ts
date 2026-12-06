/** Supabase so'rov quruvchisida .catch() yo'q va u await qilinmaguncha yuborilmaydi: ikkala xatoga yo'l qo'ymaymiz */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { join } from 'node:path';

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk(new URL('../src', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')).filter((f) => /\.tsx?$/.test(f));

test('rpc() va from() ga .catch() ulanmagan', () => {
  const bad = files.filter((f) => /\.(rpc|from)\([^;]*?\)\s*\.catch\(/s.test(readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
});

test('rpc() natijasi await qilinmay tashlab yuborilmaydi', () => {
  const bad = files.filter((f) => /void\s+(\(await [^)]*\))?[\w.()]*\.rpc\(/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
});
