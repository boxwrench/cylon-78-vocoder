// Offline support for the installed app. Bump VERSION on every deploy that changes files below.
const VERSION = "cylon-78-v1";
const SHELL = [
  "./",
  "index.html",
  "studio.css?v=2",
  "studio.js?v=5",
  "reference.js?v=3",
  "vendor/omggif.js",
  "gif.js",
  "demos.js",
  "dalek.js",
  "borg.js",
  "vendor/espeak-ng/espeak-ng.js",
  "vendor/espeak-ng/espeak-ng.wasm",
  "enamel.webp",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "icons/favicon.png"
];
// Libraries the page loads from CDNs. Cached when possible so the app also works offline.
const CDN = [
  "https://cdn.tailwindcss.com",
  "https://cdn.jsdelivr.net/npm/sam-js@0.3.1/dist/samjs.min.js",
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(SHELL);
    await Promise.all(CDN.map(async (url) => {
      try {
        const request = new Request(url, {mode: "no-cors"});
        await cache.put(request, await fetch(request));
      } catch (err) { /* cached later, on first use */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n !== VERSION).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

const fromNetwork = async (request, cache) => {
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") cache.put(request, response.clone());
  return response;
};

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith("http")) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (request.mode === "navigate") {
      // Fresh page when online, cached page when offline or on a very slow network.
      const network = fromNetwork(request, cache);
      const timeout = new Promise((resolve) => setTimeout(resolve, 4000));
      const response = await Promise.race([network.catch(() => null), timeout]);
      if (response) return response;
      return (await cache.match(request, {ignoreSearch: true})) || (await cache.match("index.html")) || network;
    }
    const cached = await cache.match(request);
    const network = fromNetwork(request, cache);
    if (cached) {
      event.waitUntil(network.catch(() => {}));
      return cached;
    }
    return network;
  })());
});
