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

/**
 * Range l'inspiration dans ces univers, sans la retirer des autres. `false` : l'un d'eux, ou
 * l'inspiration, n'existe plus.
 */
export async function placeInspiration(
  { supabase, userId }: ActionContext,
  id: string,
  universes: string[],
): Promise<boolean> {
  if (universes.length === 0) return true;
  const { error } = await supabase.from("universe_items").upsert(
    universes.map((universe_id) => ({ universe_id, inspiration_id: id, user_id: userId })),
    { onConflict: "universe_id,inspiration_id", ignoreDuplicates: true },
  );
  if (error && error.code !== "23503") throw error;
  return !error;
}
