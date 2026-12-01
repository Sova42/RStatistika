const CACHE = 'rstatistika-v1';
const ASSETS = ['./', 'index.html', 'src/app.js', 'src/csv.js', 'src/stats/descriptive.js', 'src/styles.css'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))));
