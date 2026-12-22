import "server-only";
import { createHmac } from "node:crypto";
import { getRateLimitPepper } from "@/lib/env.server";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_KEYS = 10_000;

const attempts = new Map<string, number[]>();

/**
 * Compte une tentative et dit si elle est permise : `max` par quart d'heure et par clé.
 * Compteurs en base, communs à toutes les instances du serveur (D37). La clé part en
 * empreinte HMAC : la base ne voit ni e-mail ni IP. Ce frein s'ajoute aux limites de
 * Supabase Auth, il ne les remplace pas.
 */
export async function allowAttempt(key: string, max: number): Promise<boolean> {
  try {
    const hash = createHmac("sha256", getRateLimitPepper()).update(key).digest("hex");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("allow_attempt", { p_key: hash, p_max: max });
    if (error) throw error;
    return data;
  } catch (error) {
    // Base injoignable : le frein en mémoire de l'instance prend le relais.
    logError("rate limit", error);
    return allowAttemptInMemory(key, max);
  }
}

/** Repli propre à l'instance, remis à zéro à chaque déploiement. */
export function allowAttemptInMemory(key: string, max: number, now = Date.now()): boolean {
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
