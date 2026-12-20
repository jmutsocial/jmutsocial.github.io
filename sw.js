// Rede Social Cristã JMUT — service worker
// Vai para o GitHub junto do index.html (mesma pasta).
// Funções: abrir a app mesmo com rede fraca (casca em cache,
// sempre rede primeiro) e mostrar notificações no telemóvel.

const CACHE = 'jmut-rede-v2';
const CASCA = [
  './',
  'index.html',
  'manifest.webmanifest',
  'logo-rede-icone.png',
  'logo-rede-completo.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CASCA))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(
        chaves.filter(c => c !== CACHE).map(c => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

// Rede primeiro: a app está sempre atualizada quando há ligação;
// a cache só serve de reserva sem rede. Pedidos ao motor
// (POST /rest/v1/rpc/api) nunca passam pela cache.
self.addEventListener('fetch', event => {
  const pedido = event.request;
  if (pedido.method !== 'GET') return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(pedido)
      .then(resposta => {
        if (resposta && resposta.ok) {
          const copia = resposta.clone();
          caches.open(CACHE).then(cache => cache.put(pedido, copia));
        }
        return resposta;
      })
      .catch(() => caches.match(pedido)
        .then(guardado => guardado || caches.match('./')))
  );
});

// Push futuro (quando existir servidor de push com VAPID):
// espera JSON {titulo, texto, url}.
self.addEventListener('push', event => {
  let dados = {};
  try { dados = event.data ? event.data.json() : {}; } catch (e) {}
  event.waitUntil(self.registration.showNotification(
    dados.titulo || 'Rede Social Cristã JMUT',
    {
      body: dados.texto || 'Tens novidades na rede.',
      icon: 'logo-rede-icone.png',
      badge: 'logo-rede-icone.png',
      lang: 'pt',
      tag: dados.tag || 'jmut',
      data: { url: dados.url || './' }
    }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const destino = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(janelas => {
        for (const janela of janelas) {
          if ('focus' in janela) {
            janela.postMessage({ tipo: 'ir-para', url: destino });
            return janela.focus();
          }
        }
        if (self.clients.openWindow) return self.clients.openWindow(destino);
      })
  );
});
