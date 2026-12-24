import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { PhotoSize } from "./photos";

type Client = SupabaseClient<Database>;

const BUCKET = "journal-photos";
/** Maximum de fichiers par appel, côté Supabase. */
const BATCH = 1000;

/** Le dossier porte le compte : les policies de l'espace de stockage s'appuient dessus. */
const pathOf = (userId: string, id: string, size: PhotoSize) =>
  `${userId}/${id}${size === "vignette" ? "-s" : ""}.jpg`;

/** Range un fichier. Déjà là : le même envoi a été rejoué, il n'y a rien à refaire. */
export async function storePhoto(
  supabase: Client,
  { userId, id, size, bytes }: { userId: string; id: string; size: PhotoSize; bytes: Uint8Array },
): Promise<void> {
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(pathOf(userId, id, size), bytes, { contentType: "image/jpeg" });
  if (error && !("statusCode" in error && error.statusCode === "409")) throw error;
}

export async function loadPhoto(
  supabase: Client,
  { userId, id, size }: { userId: string; id: string; size: PhotoSize },
): Promise<Blob> {
  const { data, error } = await supabase.storage.from(BUCKET).download(pathOf(userId, id, size));
  if (error) throw error;
  return data;
}

/**
 * Attache la photo à sa page. `null` : c'est fait, ou ça l'était déjà. Sinon, le message à
 * montrer : la page a disparu, ou une limite est atteinte.
 */
export async function attachPhoto(
  supabase: Client,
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

/** Efface tous les fichiers d'un compte, juste avant sa suppression (clé secrète). */
export async function removeAccountPhotos(admin: Client, userId: string): Promise<void> {
  const files = admin.storage.from(BUCKET);
  for (;;) {
    const { data, error } = await files.list(userId, { limit: BATCH });
    if (error) throw error;
    if (data.length === 0) return;
    const { data: removed, error: removeError } = await files.remove(
      data.map(({ name }) => `${userId}/${name}`),
    );
    if (removeError) throw removeError;
    if (removed.length === 0) throw new Error("Photos not removed");
  }
}

/** Efface les fichiers restés sans photo depuis plus d'un jour (D41). Tâche système. */
export async function removeOrphanPhotos(admin: Client): Promise<void> {
  const { data: names, error } = await admin.rpc("claim_orphan_photos", { p_limit: BATCH });
  if (error) throw error;
  if (names.length === 0) return;
  const { error: removeError } = await admin.storage.from(BUCKET).remove(names);
  if (removeError) throw removeError;
}
