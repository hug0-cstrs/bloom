import "server-only";
import type { ActionContext } from "@/lib/actions";
import type { Database } from "@/lib/supabase/database.types";
import { FULL } from "./images";

/** Crée l'inspiration. `null` : c'est fait, ou ça l'était déjà. Sinon, le message à montrer. */
export async function attachInspiration(
  supabase: ActionContext["supabase"],
  row: Database["public"]["Tables"]["inspirations"]["Insert"],
): Promise<string | null> {
  const { error } = await supabase.from("inspirations").insert(row);
  if (!error || error.code === "23505") return null;
  if (error.code === "54000") return FULL;
  throw error;
}
