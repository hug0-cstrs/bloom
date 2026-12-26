import { z } from "zod";
import { attachInspiration } from "@/features/inspiration/attach";
import { receiveImage } from "@/lib/images/http";

/** Ajoute une image à Inspiration (D51). */
export function POST(request: Request) {
  return receiveImage(request, {
    bucket: "inspirations",
    noun: "image",
    // Plus que pour le journal : on importe souvent toute une collection d'un coup. 100 est le plus que la base accepte.
    limit: { key: "inspiration", max: 100 },
    fields: z.object({}),
    attach: (image, _, { supabase, userId }) =>
      attachInspiration(supabase, { ...image, user_id: userId }),
  });
}
