import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hrefOf, routeOf } from '../src/lib/routes.ts';

const parse = (href: string) => {
  const u = new URL(href, 'http://x');
  return routeOf(u.pathname, (k) => u.searchParams.get(k));
};

test('har bir ekran manzilga va qaytib o‘sha ekranga aylanadi', () => {
  for (const name of ['set', 'edit', 'flash', 'learn', 'test', 'match', 'blast', 'group']) {
    assert.deepEqual(parse(hrefOf(name, 'abc-123')), { name, id: 'abc-123' });
  }
  for (const name of ['home', 'library', 'search', 'profile', 'auth', 'games', 'activity', 'tests', 'groups', 'classes', 'notices']) {
    assert.deepEqual(parse(hrefOf(name)), { name, id: undefined });
  }
});

test('id siz tahrirlash yangi to‘plam yaratish sahifasi', () => {
  assert.equal(hrefOf('edit'), '/create');
  assert.deepEqual(parse('/create'), { name: 'edit' });
});

test('noma’lum yoki yashirilgan ekran bosh sahifaga tushadi', () => {
  assert.equal(hrefOf('blocks'), '/');
  assert.equal(parse('/yoq').name, 'home');
});
