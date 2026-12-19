import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Client avec la clé secrète : contourne la RLS.
 * À n'utiliser QUE côté serveur, pour des tâches système (envoi des rappels).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SECRET_KEY manquant");
  return createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
