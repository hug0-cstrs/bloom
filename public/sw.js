/* Bloom — service worker
 * - Copies d'Aujourd'hui et des courses, lisibles sans connexion (D56)
 * - Page hors ligne pour les autres navigations
 * - Réception des notifications Web Push (iOS 16.4+ une fois l'app installée)
 * Incrémente CACHE_VERSION à chaque changement de ce fichier.
 */
const CACHE_VERSION = "bloom-v4";
const OFFLINE_URL = "/offline";

/* Un cache par page copiée. Change le numéro si leur contenu change de forme. */
const COPY_PREFIX = "bloom-copy-1:";
const COPIED_PAGES = ["/", "/maison/courses"];
const STATIC = /\/_next\/static\/[\w./~-]+\.(?:css|js|woff2)/g;
/* Au-delà, le réseau est trop lent : la copie s'affiche. */
const SLOW_MS = 5000;
/* Plusieurs gestes d'affilée ne donnent qu'une copie. */
const QUIET_MS = 2000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* Augmente quand les copies sont effacées : une copie commencée avant ne doit pas revenir. */
let generation = 0;
let saving = null;
let changed = false;

async function forgetCopies() {
  generation += 1;
  const names = await caches.keys();
  await Promise.all(names.filter((n) => n.startsWith(COPY_PREFIX)).map((n) => caches.delete(n)));
}

function saveCopies() {
  changed = true;
  saving ??= (async () => {
    while (changed) {
      changed = false;
      await wait(QUIET_MS);
      if (changed) continue;
      for (const path of COPIED_PAGES) {
        // Sans réseau, la copie précédente reste.
        await saveCopy(path).catch(() => undefined);
      }
    }
    saving = null;
  })();
  return saving;
}

async function saveCopy(path) {
  const started = generation;
  const response = await fetch(path, {
    cache: "no-store",
    redirect: "manual",
    headers: { Accept: "text/html" },
  });
  // Renvoyée vers la connexion : la session est fermée, plus rien ne doit rester.
  if (response.type === "opaqueredirect") return forgetCopies();
  if (!response.ok) return;
  const html = await response.text();
  if (!html.includes("</html>")) return;

  const name = COPY_PREFIX + path;
  const cache = await caches.open(name);
  const known = new Set((await cache.keys()).map((request) => new URL(request.url).pathname));
  const assets = new Set(html.match(STATIC));
  await cache.addAll([...assets].filter((asset) => !known.has(asset)));

  // Même réponse, avec sa CSP : ses scripts portent le nonce de cet en-tête.
  const headers = new Headers(response.headers);
  for (const header of ["content-encoding", "content-length", "vary"]) headers.delete(header);
  // Dit à la page qu'elle est une copie, et de quand (`lib/offline-copy.ts`).
  const dated = html.replace("<head>", `<head><meta name="bloom-copy" content="${Date.now()}"/>`);
  await cache.put(path, new Response(dated, { headers }));

  const stale = [...known].filter((asset) => asset !== path && !assets.has(asset));
  await Promise.all(stale.map((asset) => cache.delete(asset)));
  if (started !== generation) await caches.delete(name);
}

async function findCopy(request) {
  const { pathname } = new URL(request.url);
  if (request.method !== "GET" || !COPIED_PAGES.includes(pathname)) return undefined;
  // `has` d'abord : ouvrir un cache absent le créerait.
  if (!(await caches.has(COPY_PREFIX + pathname))) return undefined;
  return (await caches.open(COPY_PREFIX + pathname)).match(pathname);
}

async function openPage(event) {
  const network = (async () => (await event.preloadResponse) ?? fetch(event.request))();
  // L'échec est traité plus bas.
  network.catch(() => undefined);
  const copy = await findCopy(event.request);
  if (copy) {
    return Promise.race([network.catch(() => copy), wait(SLOW_MS).then(() => copy)]);
  }
  try {
    return await network;
  } catch {
    const cache = await caches.open(CACHE_VERSION);
    return (await cache.match(OFFLINE_URL)) ?? Response.error();
  }
}

/* Un fichier définitif déjà gardé ne repasse pas par le réseau. */
async function openStatic(request) {
  const saved = await caches.match(request, { ignoreVary: true });
  if (saved?.headers.get("cache-control")?.includes("immutable")) return saved;
  return fetch(request).catch(() => saved ?? Response.error());
}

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
      await Promise.all(
        keys
          .filter((k) => k !== CACHE_VERSION && !k.startsWith(COPY_PREFIX))
          .map((k) => caches.delete(k)),
      );
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable();
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "save-copies") event.waitUntil(saveCopies());
  if (event.data === "forget-copies") event.waitUntil(forgetCopies());
});

self.addEventListener("fetch", (event) => {
  const { origin, pathname } = new URL(event.request.url);
  if (origin === self.location.origin && pathname.startsWith("/_next/static/")) {
    event.respondWith(openStatic(event.request));
  } else if (event.request.mode === "navigate") {
    event.respondWith(openPage(event));
  }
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
