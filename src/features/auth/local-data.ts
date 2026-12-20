/** Clé de next-themes : un réglage de l'appareil, sans rien de personnel. */
const KEPT_KEYS = ["theme"];
/** Cache du service worker : la page hors ligne, identique pour tout le monde. */
const SHELL_CACHE = /^bloom-v\d+$/;

/** Efface de l'appareil tout ce qui vient du compte : brouillons, réponses en cache. */
export async function clearLocalData(): Promise<void> {
  sessionStorage.clear();
  for (const key of Object.keys(localStorage)) {
    if (!KEPT_KEYS.includes(key)) localStorage.removeItem(key);
  }
  if (!("caches" in window)) return;
  const names = await caches.keys();
  await Promise.all(names.filter((name) => !SHELL_CACHE.test(name)).map((n) => caches.delete(n)));
}
