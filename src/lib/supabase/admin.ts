import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdminEnv } from "@/lib/env.server";

/**
 * Client avec la clé secrète : contourne la RLS.
 * À n'utiliser QUE côté serveur, pour des tâches système (envoi des rappels).
 */
export function createAdminClient() {
  const { url, secretKey } = getSupabaseAdminEnv();
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
