import type { NextRequest } from "next/server";
import { isJournalReadable } from "@/features/journal/lock";
import { serveImage } from "@/lib/images/http";

/** Une photo du journal (D41). */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/journal/photos/[id]">,
) {
  return serveImage(request, (await params).id, {
    bucket: "journal-photos",
    // Même déjà gardée par le navigateur, une photo ne s'affiche plus une fois le journal fermé.
    isOpen: ({ supabase }) => isJournalReadable(supabase),
    async exists(id, { supabase, userId }) {
      const { data, error } = await supabase
        .from("journal_photos")
        .select("id")
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data !== null;
    },
  });
}
