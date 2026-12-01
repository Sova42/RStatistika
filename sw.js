const CACHE = 'rstatistika-v3';
const ASSETS = ['./', 'index.html', 'src/app.js', 'src/csv.js', 'src/styles.css',
  'src/stats/descriptive.js', 'src/stats/distributions.js', 'src/stats/tests.js',
  'src/stats/extra.js', 'src/stats/assumptions.js', 'src/stats/smallsample.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))));
