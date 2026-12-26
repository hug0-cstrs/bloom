import "server-only";
import type { ActionContext } from "@/lib/actions";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Attache la photo à sa page. `null` : c'est fait, ou ça l'était déjà. Sinon, le message à
 * montrer : la page a disparu, ou une limite est atteinte.
 */
export async function attachPhoto(
  supabase: ActionContext["supabase"],
  photo: Database["public"]["Tables"]["journal_photos"]["Insert"],
): Promise<string | null> {
  const { error } = await supabase.from("journal_photos").insert(photo);
  if (!error || error.code === "23505") return null;
  if (error.code === "23503") return "Cette page n'existe plus.";
  if (error.code === "54000") {
    return error.hint === "account"
      ? "Ton journal a atteint 1 000 photos. Retires-en une pour continuer."
      : "Cette page a déjà ses 6 photos.";
  }
  throw error;
}
