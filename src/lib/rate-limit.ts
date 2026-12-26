import "server-only";
import { createHmac } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/env";
import { getRateLimitPepper } from "@/lib/env.server";
import { logError } from "@/lib/log";
import type { Database } from "@/lib/supabase/database.types";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_KEYS = 10_000;

const attempts = new Map<string, number[]>();

let client: SupabaseClient<Database> | undefined;

/**
 * Client sans session ni cookies : la requête de la visiteuse ne peut pas le faire
 * échouer (jeton forgé ou expiré) pour tomber sur le frein en mémoire, plus faible.
 */
function limiterClient(): SupabaseClient<Database> {
  const { url, publishableKey } = getSupabaseEnv();
  client ??= createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}

/**
 * Compte une tentative et dit si elle est permise : `max` par quart d'heure et par clé,
 * 100 au plus : au-delà, la base refuse et seul le frein en mémoire agit.
 * Compteurs en base, communs à toutes les instances du serveur (D37). La clé part en
 * empreinte HMAC : la base ne voit ni e-mail ni IP. Ce frein s'ajoute aux limites de
 * Supabase Auth, il ne les remplace pas.
 */
export async function allowAttempt(key: string, max: number): Promise<boolean> {
  try {
    const hash = createHmac("sha256", getRateLimitPepper()).update(key).digest("hex");
    const { data, error } = await limiterClient().rpc("allow_attempt", {
      p_key: hash,
      p_max: max,
    });
    if (error) throw error;
    // `null` : table pleine (inondation probable), la base ne tranche pas.
    if (typeof data === "boolean") return data;
    logError("rate limit", { name: "RateLimitTableFull" });
  } catch (error) {
    logError("rate limit", error);
  }
  // Base injoignable ou pleine : le frein en mémoire de l'instance prend le relais.
  return allowAttemptInMemory(key, max);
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
