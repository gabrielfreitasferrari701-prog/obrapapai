// Deixa o site abrir sem internet. Com internet, usa sempre a versão mais nova.
const CACHE = 'obra-4';
const ARQUIVOS = ['/', '/estilo.css', '/js/app.js', '/js/nucleo.js', '/js/nuvem.js', '/js/exemplo.js', '/js/celular.js', '/js/versao.js', '/icone.svg',
  '/fontes/barlow-latin-400-normal.woff2', '/fontes/barlow-latin-600-normal.woff2', '/fontes/barlow-latin-700-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const velhos = (await caches.keys()).filter(k => k !== CACHE);
  await Promise.all(velhos.map(k => caches.delete(k)));
  await self.clients.claim();
  // Telas abertas numa versão que ainda não sabia se atualizar sozinha.
  if (velhos.some(k => ['obra-1', 'obra-2', 'obra-3'].includes(k))) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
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

// Notificação dos avisos. O mesmo id troca a anterior em vez de repetir.
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch { /* mostra o texto padrão */ }
  e.waitUntil(self.registration.showNotification(m.titulo || 'Avisos da obra', { body: m.texto || 'Abra para ver o que tem para hoje.', tag: m.id, icon: '/icone-192.png', lang: 'pt-BR' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const janela = abertas.find(c => !new URL(c.url).pathname.startsWith('/planilha'));
    return janela ? janela.focus() : self.clients.openWindow('/');
  })());
});
