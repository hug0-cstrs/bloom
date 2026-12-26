/**
 * Heure à laquelle `sw.js` a gardé la page affichée, en millisecondes. `null` : elle vient du
 * serveur. Lu une fois, à l'ouverture : la page reste une copie jusqu'au prochain chargement.
 */
export const copiedAt: number | null =
  typeof document === "undefined"
    ? null
    : Number(document.querySelector<HTMLMetaElement>('meta[name="bloom-copy"]')?.content) || null;

/** Demande à `sw.js` de refaire les copies lisibles sans connexion, ou de les effacer. */
export async function tellServiceWorker(message: "save-copies" | "forget-copies"): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const { active } = await navigator.serviceWorker.ready;
  active?.postMessage(message);
}
