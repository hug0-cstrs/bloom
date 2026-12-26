import type { NextRequest } from "next/server";
import { serveImage } from "@/lib/images/http";

/** Une image d'Inspiration (D51). */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/inspiration/images/[id]">,
) {
  return serveImage(request, (await params).id, {
    bucket: "inspirations",
    async exists(id, { supabase, userId }) {
      const { data, error } = await supabase
        .from("inspirations")
        .select("id")
        .eq("id", id)
        .eq("user_id", userId)
        .is("quote", null)
        .maybeSingle();
      if (error) throw error;
      return data !== null;
    },
  });
}
