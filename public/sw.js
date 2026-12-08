// Internetsiz ishlash: ilova sahifalari va ularning fayllari oldindan saqlanadi.
// Sahifalar bo'sh qobiq (ma'lumot qurilmada), shuning uchun /set?id=... uchun ham bitta saqlangan /set yetadi.
const CACHE = 'vocaapp-v55';
const ROUTES = [
  '/', '/create', '/edit', '/set', '/library', '/search', '/profile', '/auth/sign-in', '/auth/reset', '/privacy', '/admin', '/settings', '/drafts', '/games', '/activity', '/tests', '/groups', '/classes', '/group', '/notifications',
  '/study/flashcards', '/study/learn', '/study/test', '/study/match', '/study/blast',
];
const FILES = ['/manifest.webmanifest', '/favicon-48.png', '/icon-192.png', '/apple-touch-icon.png', '/welcome.jpg'];

async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES);
  const assets = new Set();
  await Promise.all(
    ROUTES.map(async (path) => {
      const res = await fetch(path, { cache: 'reload' });
      if (!res.ok) throw new Error('precache ' + path);
      const html = await res.clone().text();
      await cache.put(path, res);
      for (const m of html.matchAll(/\/_next\/static\/[^"'\\\s)<>]+/g)) assets.add(m[0]);
    })
  );
  await Promise.all([...assets].map((url) => cache.add(url)));
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase va tashqi so'rovlar saqlanmaydi

  // Sahifa: avval internet, bo'lmasa saqlangan nusxa
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && ROUTES.includes(url.pathname)) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(url.pathname)) || (await caches.match('/')) || Response.error())
    );
    return;
  }

  // O'zgarmas fayllar: avval saqlangani
  if (url.pathname.startsWith('/_next/static/') || FILES.includes(url.pathname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
  }
  // Qolgani (Next.js'ning ichki so'rovlari) internetdan: uzilsa, Next sahifani to'liq qayta yuklaydi
});

// ---------- push bildirishnomalar (ilova yopiq bo'lsa ham) ----------
self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { body: e.data ? e.data.text() : '' };
  }
  e.waitUntil(
    self.registration.showNotification(d.title || 'VocaApp', {
      body: d.body || '',
      icon: '/icon-192.png',
      tag: d.tag || undefined,
      renotify: !!d.tag,
      vibrate: [120, 60, 120],
      data: { url: d.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const win = list.find((c) => new URL(c.url).origin === self.location.origin);
      if (!win) return self.clients.openWindow(url);
      return win.focus().then(() => win.navigate(url)).catch(() => self.clients.openWindow(url));
    })
  );
});
