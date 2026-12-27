import { tellServiceWorker } from "@/lib/offline-copy";

/** Cache du service worker : la page hors ligne, identique pour tout le monde. */
const SHELL_CACHE = /^bloom-v\d+$/;

/** Efface de l'appareil tout ce qui vient du compte : brouillons, pages lisibles sans connexion. */
export async function clearLocalData(): Promise<void> {
  sessionStorage.clear();
  localStorage.clear();
  if (!("caches" in window)) return;
  // Une copie en cours de téléchargement ne doit pas revenir après l'effacement.
  void tellServiceWorker("forget-copies");
  const names = await caches.keys();
  await Promise.all(names.filter((name) => !SHELL_CACHE.test(name)).map((n) => caches.delete(n)));
}
