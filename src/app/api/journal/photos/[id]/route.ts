import type { NextRequest } from "next/server";
import { z } from "zod";
import { isJournalReadable } from "@/features/journal/lock";
import { loadPhoto } from "@/features/journal/photo-store";
import type { PhotoSize } from "@/features/journal/photos";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

/**
 * Une photo du journal (D41). Le navigateur peut la garder, mais doit redemander à chaque fois :
 * après une déconnexion, ou depuis un autre compte sur le même appareil, elle ne s'affiche plus.
 */
const HEADERS = {
  "Cache-Control": "private, no-cache",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
};

const answer = (status: number) => new Response(null, { status, headers: HEADERS });

export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/journal/photos/[id]">,
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return answer(401);

  const id = z
    .uuid()
    .toLowerCase()
    .safeParse((await params).id);
  if (!id.success) return answer(404);
  const size: PhotoSize =
    request.nextUrl.searchParams.get("taille") === "vignette" ? "vignette" : "photo";

  try {
    // Même déjà gardée par le navigateur, une photo ne s'affiche plus une fois le journal fermé.
    if (!(await isJournalReadable(supabase))) return answer(423);
    const { data, error } = await supabase
      .from("journal_photos")
      .select("id")
      .eq("id", id.data)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return answer(404);

    // Le contenu d'une photo ne change jamais : son identifiant suffit à la reconnaître.
    const etag = `"${id.data}-${size}"`;
    const headers = { ...HEADERS, ETag: etag };
    if (request.headers.get("if-none-match")?.includes(etag)) {
      return new Response(null, { status: 304, headers });
    }
    const file = await loadPhoto(supabase, { userId, id: id.data, size });
    return new Response(file, { headers: { ...headers, "Content-Type": "image/jpeg" } });
  } catch (error) {
    logError("Reading a journal photo failed", error);
    return answer(500);
  }
}
