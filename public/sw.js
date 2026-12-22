// Deixa o site abrir sem internet. Com internet, usa sempre a versão mais nova.
const CACHE = 'obra-2';
const ARQUIVOS = ['/', '/estilo.css', '/js/app.js', '/js/nucleo.js', '/js/nuvem.js', '/js/exemplo.js', '/icone.svg',
  '/fontes/barlow-latin-400-normal.woff2', '/fontes/barlow-latin-600-normal.woff2', '/fontes/barlow-latin-700-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request, { signal: AbortSignal.timeout(6000) });
      if (r.ok) cache.put(u.pathname, r.clone());
      return r;
    } catch {
      return (await cache.match(u.pathname)) || Response.error();
    }
  })());
});
