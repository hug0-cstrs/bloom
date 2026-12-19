import "server-only";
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

/** Secret partagé avec pg_cron : 32 caractères minimum. */
export function getCronSecret(): string {
  return readEnv(z.object({ CRON_SECRET: z.string().min(32) }), process.env).CRON_SECRET;
}
