// Permet obrir el planetari sense connexió. Primer prova la xarxa, perquè els canvis
// publicats arribin sols; si falla o triga massa, serveix la còpia desada.
const COPIA = "cel-v1";
const FITXERS = ["./", "estil.css", "manifest.webmanifest", "js/astronomy.browser.min.js", "js/dades.js", "js/textos.js", "js/cel-gl.js", "js/agenda.js", "js/agenda-fil.js", "js/orienta.js", "js/foto.js", "js/foto-fil.js", "js/planetari.js", "js/instal.js",
  "tipus/alegreya-sans-400.woff2", "tipus/alegreya-sans-500.woff2", "tipus/alegreya-sans-700.woff2", "tipus/marcellus-400.woff2",
  "icones/icona-192.png", "icones/icona-180.png"];

self.addEventListener("install", e => e.waitUntil(
  caches.open(COPIA).then(c => c.addAll(FITXERS.map(f => new Request(f, {cache: "no-cache"})))).then(() => self.skipWaiting())));

// Només esborra còpies pròpies: altres webs del mateix domini poden tenir les seves
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("cel-") && k !== COPIA).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  const xarxa = (async () => {
    const resp = await fetch(r.url, {cache: "no-cache"});
    if (resp.ok) await (await caches.open(COPIA)).put(r.url, resp.clone());
    return resp;
  })();
  e.waitUntil(xarxa.catch(() => {}));
  e.respondWith((async () => {
    const desada = await (await caches.open(COPIA)).match(r.url, {ignoreSearch: true});
    if (!desada) return xarxa;
    const espera = new Promise(ok => setTimeout(ok, 3000, desada));
    return Promise.race([xarxa.catch(() => desada), espera]);
  })());
});
