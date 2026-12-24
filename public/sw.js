// Deixa o site abrir sem internet. Com internet, usa sempre a versão mais nova.
const CACHE = 'obra-6';
// Quantas notificações chegaram e ainda não foram vistas. O celular.js zera.
const NAO_VISTAS = 'nao-vistas';
const ARQUIVOS = ['/', '/estilo.css', '/js/app.js', '/js/nucleo.js', '/js/nuvem.js', '/js/exemplo.js', '/js/celular.js', '/js/pdf.js', '/js/versao.js', '/icone.svg',
  '/fontes/barlow-latin-400-normal.woff2', '/fontes/barlow-latin-600-normal.woff2', '/fontes/barlow-latin-700-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const velhos = (await caches.keys()).filter(k => k !== CACHE && k !== NAO_VISTAS);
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

// Número no ícone, como no WhatsApp. Em fila, para duas notificações juntas não contarem como uma.
let contagem = Promise.resolve();
const contar = () => (contagem = contagem.then(async () => {
  const guarda = await caches.open(NAO_VISTAS);
  const total = (Number(await (await guarda.match('/total'))?.text()) || 0) + 1;
  await guarda.put('/total', new Response(String(total)));
  await self.navigator.setAppBadge?.(total);
  // Quem já está olhando a tela de avisos zera na hora.
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage('chegou');
}).catch(() => {}));

// Notificação dos avisos. O mesmo id troca a anterior em vez de repetir.
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch { /* mostra o texto padrão */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(m.titulo || 'Avisos da obra', { body: m.texto || 'Abra para ver o que tem para hoje.', tag: m.id, icon: '/icone-192.png', lang: 'pt-BR' }),
    contar(),
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const janela = abertas.find(c => !new URL(c.url).pathname.startsWith('/planilha'));
    if (!janela) return self.clients.openWindow('/');
    janela.postMessage('abrir');
    return janela.focus();
  })());
});
