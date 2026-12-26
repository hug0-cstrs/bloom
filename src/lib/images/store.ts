import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { ImageSize } from "./limits";

type Client = SupabaseClient<Database>;

/** Espaces de stockage privés, avec un dossier par compte. */
const BUCKETS = ["journal-photos", "inspirations"] as const;
export type Bucket = (typeof BUCKETS)[number];

type StoredImage = { bucket: Bucket; userId: string; id: string; size: ImageSize };

/** Maximum de fichiers par appel, côté Supabase. */
const BATCH = 1000;

/** Le dossier porte le compte : les policies de l'espace de stockage s'appuient dessus. */
const pathOf = ({ userId, id, size }: StoredImage) =>
  `${userId}/${id}${size === "vignette" ? "-s" : ""}.jpg`;

/** Range un fichier. Déjà là : le même envoi a été rejoué, il n'y a rien à refaire. */
export async function storeImage(
  supabase: Client,
  { bytes, ...image }: StoredImage & { bytes: Uint8Array },
): Promise<void> {
  const { error } = await supabase.storage
    .from(image.bucket)
    .upload(pathOf(image), bytes, { contentType: "image/jpeg" });
  if (error && !("statusCode" in error && error.statusCode === "409")) throw error;
}

export async function loadImage(supabase: Client, image: StoredImage): Promise<Blob> {
  const { data, error } = await supabase.storage.from(image.bucket).download(pathOf(image));
  if (error) throw error;
  return data;
}

/** Efface tous les fichiers d'un compte, juste avant sa suppression (clé secrète). */
export async function removeAccountImages(admin: Client, userId: string): Promise<void> {
  for (const bucket of BUCKETS) {
    const files = admin.storage.from(bucket);
    for (;;) {
      const { data, error } = await files.list(userId, { limit: BATCH });
      if (error) throw error;
      if (data.length === 0) break;
      const { data: removed, error: removeError } = await files.remove(
        data.map(({ name }) => `${userId}/${name}`),
      );
      if (removeError) throw removeError;
      if (removed.length === 0) throw new Error("Images not removed");
    }
  }
}

/** Efface les fichiers restés sans image depuis plus d'un jour (D41). Tâche système. */
export async function removeOrphanImages(admin: Client): Promise<void> {
  await Promise.all(
    BUCKETS.map(async (bucket) => {
      const { data: names, error } = await admin.rpc("claim_orphan_photos", {
        p_limit: BATCH,
        p_bucket: bucket,
      });
      if (error) throw error;
      if (names.length === 0) return;
      const { error: removeError } = await admin.storage.from(bucket).remove(names);
      if (removeError) throw removeError;
    }),
  );
}
