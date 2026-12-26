import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import type { ActionContext } from "@/lib/actions";
import { logError } from "@/lib/log";
import { allowAttempt } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { cleanJpeg } from "./jpeg";
import { IMAGE_SIDE, MAX_IMAGE_BYTES, THUMB_SIDE, type ImageSize, type Noun } from "./limits";
import { loadImage, storeImage, type Bucket } from "./store";

/** L'image, sa vignette et l'enveloppe du formulaire. */
const MAX_BODY_BYTES = 3 * 1024 * 1024;

const imageId = z.uuid().toLowerCase();
const file = z.instanceof(Blob).refine(({ size }) => size > 0 && size <= MAX_IMAGE_BYTES);
const UploadSchema = z.object({ id: imageId, photo: file, thumb: file });

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

async function signedIn(): Promise<ActionContext | null> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  return userId ? { supabase, userId } : null;
}

async function readJpeg(blob: Blob, side: number) {
  const image = cleanJpeg(new Uint8Array(await blob.arrayBuffer()));
  return image && Math.max(image.width, image.height) <= side ? image : null;
}

/**
 * Reçoit une image et sa vignette (D41). Une route plutôt qu'une Server Action : les actions
 * passent une par une, un envoi lent bloquerait les autres. Le contenu est relu ici : vrai JPEG,
 * vraies dimensions, métadonnées retirées.
 */
export async function receiveImage<Fields>(
  request: Request,
  {
    bucket,
    noun,
    limit,
    fields,
    refusal,
    attach,
  }: {
    bucket: Bucket;
    noun: Noun;
    /** Envois permis par quart d'heure. */
    limit: { key: string; max: number };
    /** Les autres champs du formulaire. */
    fields: z.ZodType<Fields>;
    /** Avant de ranger des fichiers : ce qui empêche l'ajout, à montrer. */
    refusal?: (fields: Fields, context: ActionContext) => Promise<string | null>;
    /** Crée la ligne. `null` : c'est fait, ou ça l'était déjà. Sinon, le message à montrer. */
    attach: (
      image: { id: string; width: number; height: number },
      fields: Fields,
      context: ActionContext,
    ) => Promise<string | null>;
  },
): Promise<Response> {
  const context = await signedIn();
  if (!context) return refuse("Ta session a expiré, reconnecte-toi.", 401);
  const { supabase, userId } = context;
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) {
    return refuse(`Cette ${noun} est trop lourde.`, 413);
  }
  if (!(await allowAttempt(`${limit.key}:${userId}`, limit.max))) {
    return refuse(`Beaucoup de ${noun}s d'un coup. Réessaie dans un quart d'heure.`, 429);
  }

  const unreadable = () => refuse(`Cette ${noun} n'a pas pu être lue.`, 400);
  const form = await request.formData().catch(() => null);
  const values = form && Object.fromEntries(form);
  const upload = UploadSchema.safeParse(values);
  const others = fields.safeParse(values);
  if (!upload.success || !others.success) return unreadable();
  const { id } = upload.data;
  const [photo, thumb] = await Promise.all([
    readJpeg(upload.data.photo, IMAGE_SIDE),
    readJpeg(upload.data.thumb, THUMB_SIDE),
  ]);
  if (!photo || !thumb) return unreadable();

  try {
    const refused = await refusal?.(others.data, context);
    if (refused) return refuse(refused, 404);

    // Les fichiers d'abord : une image affichée a toujours les siens. Un envoi interrompu ne
    // laisse que des fichiers seuls, retirés plus tard par le nettoyage.
    await Promise.all([
      storeImage(supabase, { bucket, userId, id, size: "photo", bytes: photo.bytes }),
      storeImage(supabase, { bucket, userId, id, size: "vignette", bytes: thumb.bytes }),
    ]);
    const { width, height } = photo;
    const problem = await attach({ id, width, height }, others.data, context);
    return problem ? refuse(problem, 409) : NextResponse.json({ ok: true });
  } catch (error) {
    logError(`Adding to ${bucket} failed`, error);
    const label = noun === "photo" ? "La photo" : "L'image";
    return refuse(`${label} n'a pas pu être enregistrée. Réessaie dans un instant.`, 500);
  }
}

/**
 * Le navigateur peut garder une image, mais doit redemander à chaque fois : après une
 * déconnexion, ou depuis un autre compte sur le même appareil, elle ne s'affiche plus.
 */
const HEADERS = {
  "Cache-Control": "private, no-cache",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
};

const answer = (status: number) => new Response(null, { status, headers: HEADERS });

/** Rend une image du compte connecté, ou sa vignette avec `?taille=vignette` (D41). */
export async function serveImage(
  request: NextRequest,
  rawId: string,
  {
    bucket,
    isOpen,
    exists,
  }: {
    bucket: Bucket;
    /** `false` : rien ne se montre pour le moment. */
    isOpen?: (context: ActionContext) => Promise<boolean>;
    /** L'image existe-t-elle encore, et dans ce compte ? */
    exists: (id: string, context: ActionContext) => Promise<boolean>;
  },
): Promise<Response> {
  const context = await signedIn();
  if (!context) return answer(401);
  const parsed = imageId.safeParse(rawId);
  if (!parsed.success) return answer(404);
  const id = parsed.data;
  const size: ImageSize =
    request.nextUrl.searchParams.get("taille") === "vignette" ? "vignette" : "photo";

  try {
    if (isOpen && !(await isOpen(context))) return answer(423);
    if (!(await exists(id, context))) return answer(404);

    // Le contenu d'une image ne change jamais : son identifiant suffit à la reconnaître.
    const etag = `"${id}-${size}"`;
    const headers = { ...HEADERS, ETag: etag };
    if (request.headers.get("if-none-match")?.includes(etag)) {
      return new Response(null, { status: 304, headers });
    }
    const { supabase, userId } = context;
    const image = await loadImage(supabase, { bucket, userId, id, size });
    return new Response(image, { headers: { ...headers, "Content-Type": "image/jpeg" } });
  } catch (error) {
    logError(`Reading from ${bucket} failed`, error);
    return answer(500);
  }
}
