import "server-only";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_KEYS = 10_000;

const attempts = new Map<string, number[]>();

/**
 * Compte une tentative et dit si elle est permise : `max` par quart d'heure et par clé.
 * Compteurs en mémoire, donc propres à chaque instance du serveur : ce frein
 * s'ajoute aux limites de Supabase Auth, il ne les remplace pas.
 */
export function allowAttempt(key: string, max: number, now = Date.now()): boolean {
  const recent = (attempts.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  const allowed = recent.length < max;
  if (allowed) recent.push(now);

  // Réinsérée en dernier : la première clé de la Map est toujours la moins récente.
  attempts.delete(key);
  attempts.set(key, recent);
  if (attempts.size > MAX_KEYS) attempts.delete(attempts.keys().next().value!);

  return allowed;
}

/** Vercel écrase `x-forwarded-for` : sa première adresse est celle du visiteur. */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
