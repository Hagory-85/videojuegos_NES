// Catálogo NES: guarda la app para abrirla sin conexión. Al cambiar un archivo, sube el número de VERSION.
const VERSION = "nes-app-1";
const ARCHIVOS = ["./", "index.html", "estilo.css", "app.js", "catalogo.json", "sql-wasm.js", "sql-wasm.wasm",
  "manifest.webmanifest", "icono-180.png", "icono-192.png", "icono-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION)
  .then(c => c.addAll(ARCHIVOS.map(a => new Request(a, {cache: "reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith("nes-app-") && k !== VERSION).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, {ignoreSearch: true}))
    .then(r => r || fetch(e.request).catch(x => {
      if (e.request.mode === "navigate") return caches.match("index.html");
      throw x;
    })));
});
