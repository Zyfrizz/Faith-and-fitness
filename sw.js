// Service worker: lets the app open offline and pick up new versions on its own.
// Bump VERSION with each release (it matches the ?v= tags in index.html and the imports).
const VERSION = '1.10';
const SHELL = `shell-${VERSION}`;
const RUNTIME = 'runtime-v1';
const SHELL_FILES = [
  './', 'index.html', 'manifest.webmanifest',
  `css/styles.css?v=${VERSION}`, `js/app.js?v=${VERSION}`, `js/store.js?v=${VERSION}`,
  `js/plan.js?v=${VERSION}`, `js/content.js?v=${VERSION}`,
  'data/exercises.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('shell-') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Pages: try the network first so updates show right away, fall back to the saved copy offline.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(SHELL).then(c => c.put('index.html', copy));
      return res;
    }).catch(() => caches.match('index.html', { ignoreSearch: true })));
    return;
  }

  // Everything else (app files, Bible books, exercise pictures, fonts): use the saved copy,
  // and fetch and save it the first time it's needed.
  event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') {
      const copy = res.clone();
      caches.open(url.origin === location.origin ? SHELL : RUNTIME).then(c => c.put(req, copy));
    }
    return res;
  })));
});
