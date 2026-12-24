import { NextResponse } from "next/server";
import { z } from "zod";
import { cleanJpeg } from "@/features/journal/jpeg";
import { attachPhoto, storePhoto } from "@/features/journal/photo-store";
import { MAX_PHOTO_BYTES, PHOTO_SIDE, THUMB_SIDE } from "@/features/journal/photos";
import { logError } from "@/lib/log";
import { allowAttempt } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

/** La photo, sa vignette et l'enveloppe du formulaire. */
const MAX_BODY_BYTES = 3 * 1024 * 1024;

const file = z.instanceof(Blob).refine(({ size }) => size > 0 && size <= MAX_PHOTO_BYTES);
const UploadSchema = z.object({
  id: z.uuid().toLowerCase(),
  entry: z.uuid().toLowerCase(),
  photo: file,
  thumb: file,
});

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

async function readJpeg(blob: Blob, side: number) {
  const image = cleanJpeg(new Uint8Array(await blob.arrayBuffer()));
  return image && Math.max(image.width, image.height) <= side ? image : null;
}

/**
 * Ajoute une photo à une page (D41). Une route plutôt qu'une Server Action : les actions passent
 * une par une, un envoi lent bloquerait l'enregistrement du texte. Le contenu est relu ici :
 * vrai JPEG, vraies dimensions, métadonnées retirées.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return refuse("Ta session a expiré, reconnecte-toi.", 401);
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) {
    return refuse("Cette photo est trop lourde.", 413);
  }
  if (!(await allowAttempt(`journal-photo:${userId}`, 60))) {
    return refuse("Beaucoup de photos d'un coup. Réessaie dans un quart d'heure.", 429);
  }

  const form = await request.formData().catch(() => null);
  const parsed = UploadSchema.safeParse(form && Object.fromEntries(form));
  if (!parsed.success) return refuse("Cette photo n'a pas pu être lue.", 400);
  const { id, entry } = parsed.data;
  const [photo, thumb] = await Promise.all([
    readJpeg(parsed.data.photo, PHOTO_SIDE),
    readJpeg(parsed.data.thumb, THUMB_SIDE),
  ]);
  if (!photo || !thumb) return refuse("Cette photo n'a pas pu être lue.", 400);

  try {
    // Avant de ranger des fichiers : la page est bien à ce compte.
    const { data: page, error } = await supabase
      .from("journal_entries")
      .select("id")
      .eq("id", entry)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!page) return refuse("Cette page n'existe plus.", 404);

    // Les fichiers d'abord : une photo affichée a toujours les siens. Un envoi interrompu ne
    // laisse que des fichiers seuls, retirés plus tard par le nettoyage.
    await Promise.all([
      storePhoto(supabase, { userId, id, size: "photo", bytes: photo.bytes }),
      storePhoto(supabase, { userId, id, size: "vignette", bytes: thumb.bytes }),
    ]);
    const { width, height } = photo;
    const problem = await attachPhoto(supabase, {
      id,
      entry_id: entry,
      user_id: userId,
      width,
      height,
    });
    return problem ? refuse(problem, 409) : NextResponse.json({ ok: true });
  } catch (error) {
    logError("Adding a journal photo failed", error);
    return refuse("La photo n'a pas pu être enregistrée. Réessaie dans un instant.", 500);
  }
}
