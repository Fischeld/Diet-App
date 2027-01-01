// Alte Adresse: sport/ wird jetzt im Repo Fischeld/apps gepflegt. Diese Datei holt jede Datei von dort,
// damit vorhandene Home-Bildschirm-Symbole samt Daten weiterlaufen und immer die neueste Version zeigen.
// Service Worker: offline-fähig, "Network first" (online immer neueste Version).
const CACHE = 'sport-v7';
const FILES = ['./', 'index.html', 'manifest.json', 'app.js', 'uebungen.js', 'stimme.json', 'stimme.mp3', 'figur.js', 'three.min.js', 'icon-180.png', 'icon-512.png'];

const ALT = new URL('./', location).pathname, NEU = '/apps/sport/';

async function holen(url) {
  const u = new URL(url);
  if (u.pathname.startsWith(ALT)) {
    try {
      const r = await fetch(NEU + u.pathname.slice(ALT.length) + u.search, { cache: 'no-cache', credentials: 'same-origin' });
      // Neu verpackt, damit die Antwort für den Browser zur alten Adresse gehört.
      if (r.ok) return new Response(r.body, { status: r.status, headers: r.headers });
    } catch (e) {}
  }
  return fetch(new Request(url, { cache: 'no-cache', credentials: 'same-origin' }));
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(FILES.map(f => holen(new URL(f, location).href).then(r => { if (!r.ok) throw new Error(f); return c.put(f, r); }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('sport-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    holen(req.url)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
