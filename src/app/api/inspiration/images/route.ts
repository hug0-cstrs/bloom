import { z } from "zod";
import { attachImage } from "@/features/inspiration/attach-image";
import { receiveImage } from "@/lib/images/http";

/** Ajoute une image à Inspiration (D51). */
export function POST(request: Request) {
  return receiveImage(request, {
    bucket: "inspirations",
    noun: "image",
    // Plus que pour le journal : on importe souvent toute une collection d'un coup.
    limit: { key: "inspiration", max: 120 },
    fields: z.object({}),
    attach: (image, _, { supabase, userId }) =>
      attachImage(supabase, { ...image, user_id: userId }),
  });
}
