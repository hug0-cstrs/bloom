import "server-only";
import type { ActionContext } from "@/lib/actions";
import { logError } from "@/lib/log";

/**
 * Crée les routines et habitudes de départ au premier passage (`seed_defaults`, idempotente).
 * Un échec n'empêche pas d'entrer : le passage suivant réessaie.
 */
export async function seedDefaults(supabase: ActionContext["supabase"]) {
  const { error } = await supabase.rpc("seed_defaults");
  if (error) logError("Default routines seeding failed", error);
}
