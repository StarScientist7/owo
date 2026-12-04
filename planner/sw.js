// OWO Planner offline cache. Bump CACHE on every release so phones pick up the new files.
const CACHE = 'owo-planner-1.1.0';
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'owo.js', 'manifest.webmanifest',
  'fonts/sans.ttf', 'fonts/sans-medium.ttf', 'fonts/serif.ttf', 'fonts/serif-italic.ttf',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable.png',
  ...['tick', 'untick', 'add', 'complete', 'daily', 'keepsake', 'delete', 'undo'].map(n => `sounds/${n}.mp3`),
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('owo-planner-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// cache first (works offline), network as fallback
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r)));
});
