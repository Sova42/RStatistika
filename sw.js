const CACHE = 'rstatistika-v16';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-maskable.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'src/app.js', 'src/csv.js', 'src/wizard.js', 'src/methods.js', 'src/protocol.js',
  'src/charts.js', 'src/samples.js', 'src/styles.css', 'src/overview.js', 'src/overview.css',
  'src/stats/descriptive.js', 'src/stats/distributions.js', 'src/stats/tests.js', 'src/stats/extra.js',
  'src/stats/assumptions.js', 'src/stats/smallsample.js', 'src/stats/exact.js', 'src/stats/outliers.js', 'src/stats/posthoc.js', 'src/stats/dunn.js', 'src/stats/variants.js', 'src/stats/models.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(res => {
        if (res.ok && new URL(e.request.url).origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
