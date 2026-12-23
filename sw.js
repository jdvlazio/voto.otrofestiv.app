// Guarda las páginas en el celular para que el pase y el lector abran sin internet. Los datos no pasan por acá: van por POST y cada página guarda los suyos.
// El servidor llena la versión y la lista. Se guarda todo o nada: nunca una página nueva con piezas viejas.
const CAJA = 'voto-82589f4e0d15', LISTA = ["/app.css","/jsqr.js","/qrcode.js","/agregar-a-apple-wallet.svg","/agregar-a-google-wallet.svg","/comun.js","/coordinador.html","/coordinador.js","/estilo.css","/index.html","/lector.html","/lector.js","/logo-correo.png","/pase.js","/robots.js","/votar.html","/votar.js","/fonts/plus-jakarta-sans-latin-400-normal.woff2","/fonts/plus-jakarta-sans-latin-500-normal.woff2","/fonts/plus-jakarta-sans-latin-600-normal.woff2","/fonts/plus-jakarta-sans-latin-700-normal.woff2","/fonts/plus-jakarta-sans-latin-800-normal.woff2","/src/view/components.js","/src/config.js","/src/fichas.js","/src/storage/storage.js","/src/domain/time.js","/src/domain/film.js","/src/i18n/i18n.js","/src/state/state.js","/"];
self.addEventListener('install', e => e.waitUntil(caches.open(CAJA).then(c => c.addAll(LISTA.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('voto-') && n !== CAJA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
// Primero lo guardado, sin esperar a la red: con mala señal un pedido puede colgarse. Lo nuevo llega con la versión siguiente.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !LISTA.includes(u.pathname)) return;
  e.respondWith(caches.open(CAJA).then(c => c.match(u.pathname)).then(r => r || fetch(e.request)));
});
