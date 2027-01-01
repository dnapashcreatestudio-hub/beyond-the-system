/* Beyond the System — service worker (makes the app installable + work offline)
   - The app page: tries the internet first (so updates arrive), uses the saved copy when offline.
   - Pictures + icons: saved the first time they load, then used from the phone.
   Change VERSION when this file changes. */
const VERSION = 'bts-83';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => {
        if (k === VERSION) return null;
        if (k.startsWith('bts-pics')) return null;         // keep saved pictures between updates
        return caches.delete(k);
      })))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;              // outside files: let the browser handle them
  if (/\/(holo|orbis)\//.test(url.pathname)) return;      // the test pages are not the app: never save them as the app page

  // The app page itself: internet first, saved copy when offline
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put('./index.html', copy)); }
        return res;
      }).catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }

  // Pictures and everything else: saved copy first, internet if missing
  const store = url.pathname.includes('/pics/') ? 'bts-pics-1' : VERSION;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(store).then((c) => c.put(req, copy)); }
      return res;
    }))
  );
});
