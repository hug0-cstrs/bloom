/* Bloom — service worker
 * - Page hors ligne pour les navigations
 * - Réception des notifications Web Push (iOS 16.4+ une fois l'app installée)
 * Incrémente CACHE_VERSION à chaque changement de ce fichier.
 */
const CACHE_VERSION = "bloom-v3";
const OFFLINE_URL = "/offline";

/* Une notification n'ouvre qu'une page de Bloom, jamais un autre site. */
function toInternalUrl(url) {
  const { origin } = self.location;
  try {
    const target = new URL(typeof url === "string" ? url : "/", origin);
    return target.origin === origin ? target.href : origin + "/";
  } catch {
    return origin + "/";
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const page = await fetch(OFFLINE_URL, { cache: "reload" });
      if (!page.ok) throw new Error("Offline page unavailable");
      // Styles et polices de la page hors ligne : sans eux, elle s'afficherait nue.
      const html = await page.clone().text();
      const assets = new Set(html.match(/\/_next\/static\/[\w./~-]+\.(?:css|woff2)/g));
      const cache = await caches.open(CACHE_VERSION);
      await cache.addAll([...assets]);
      await cache.put(OFFLINE_URL, page);
    })(),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)));
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable();
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.destination === "style" || event.request.destination === "font") {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cache = await caches.open(CACHE_VERSION);
        return (await cache.match(event.request)) ?? Response.error();
      }),
    );
    return;
  }
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    (async () => {
      try {
        const preloaded = await event.preloadResponse;
        if (preloaded) return preloaded;
        return await fetch(event.request);
      } catch {
        const cache = await caches.open(CACHE_VERSION);
        return (await cache.match(OFFLINE_URL)) ?? Response.error();
      }
    })(),
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Bloom";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      tag: data.tag,
      data: { url: toInternalUrl(data.url) },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = toInternalUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if ("focus" in client) {
          if ("navigate" in client) await client.navigate(url);
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});
