import "server-only";
import type { ActionContext } from "@/lib/actions";
import type { Database } from "@/lib/supabase/database.types";
import { MAX_INSPIRATIONS } from "./images";

/** Crée l'inspiration. `null` : c'est fait, ou ça l'était déjà. Sinon, le message à montrer. */
export async function attachImage(
  supabase: ActionContext["supabase"],
  image: Database["public"]["Tables"]["inspirations"]["Insert"],
): Promise<string | null> {
  const { error } = await supabase.from("inspirations").insert(image);
  if (!error || error.code === "23505") return null;
  if (error.code === "54000") {
    return `Tu as déjà ${MAX_INSPIRATIONS} inspirations. Supprimes-en une pour continuer.`;
  }
  throw error;
}
