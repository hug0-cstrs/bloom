import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { getSupabaseEnv, getVapidPublicKey, readEnv } from "./env";

/** Accès administrateur : contourne la RLS, réservé aux tâches système. */
export function getSupabaseAdminEnv() {
  const { SUPABASE_SECRET_KEY } = readEnv(
    z.object({ SUPABASE_SECRET_KEY: z.string() }),
    process.env,
  );
  return { url: getSupabaseEnv().url, secretKey: SUPABASE_SECRET_KEY };
}

export function getVapidDetails() {
  const env = readEnv(
    z.object({
      VAPID_SUBJECT: z.string().regex(/^(mailto:|https:\/\/)/),
      VAPID_PRIVATE_KEY: z.string(),
    }),
    process.env,
  );
  return {
    subject: env.VAPID_SUBJECT,
    publicKey: getVapidPublicKey(),
    privateKey: env.VAPID_PRIVATE_KEY,
  };
}

/**
 * Secret des empreintes de limites d'essais (D37), dérivé de la clé secrète : il ne sert
 * qu'à calculer des HMAC, jamais à appeler Supabase. Une rotation de la clé remet
 * seulement les compteurs à zéro.
 */
export function getRateLimitPepper(): Buffer {
  const { secretKey } = getSupabaseAdminEnv();
  return createHash("sha256").update(`bloom-rate-limit:${secretKey}`).digest();
}

/**
 * Secret qui signe l'ouverture du journal sur un appareil (D44), dérivé de la clé secrète.
 * Une rotation de la clé referme seulement les journaux ouverts.
 */
export function getJournalLockKey(): Buffer {
  const { secretKey } = getSupabaseAdminEnv();
  return createHash("sha256").update(`bloom-journal-lock:${secretKey}`).digest();
}

/** Secret partagé avec pg_cron : 32 caractères minimum. */
export function getCronSecret(): string {
  return readEnv(z.object({ CRON_SECRET: z.string().min(32) }), process.env).CRON_SECRET;
}
