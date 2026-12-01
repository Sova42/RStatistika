const CACHE = 'rstatistika-v11';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-maskable.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'src/app.js', 'src/csv.js', 'src/wizard.js', 'src/methods.js', 'src/protocol.js',
  'src/charts.js', 'src/samples.js', 'src/styles.css',
  'src/stats/descriptive.js', 'src/stats/distributions.js', 'src/stats/tests.js', 'src/stats/extra.js',
  'src/stats/assumptions.js', 'src/stats/smallsample.js', 'src/stats/exact.js', 'src/stats/outliers.js', 'src/stats/posthoc.js', 'src/stats/dunn.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))));
