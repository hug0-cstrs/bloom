import { z } from "zod";
import { attachPhoto } from "@/features/journal/attach-photo";
import { receiveImage } from "@/lib/images/http";

/** Ajoute une photo à une page du journal (D41). */
export function POST(request: Request) {
  return receiveImage(request, {
    bucket: "journal-photos",
    noun: "photo",
    limit: { key: "journal-photo", max: 60 },
    fields: z.object({ entry: z.uuid().toLowerCase() }),
    async refusal({ entry }, { supabase, userId }) {
      const { data, error } = await supabase
        .from("journal_entries")
        .select("id")
        .eq("id", entry)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data ? null : "Cette page n'existe plus.";
    },
    attach: (photo, { entry }, { supabase, userId }) =>
      attachPhoto(supabase, { ...photo, entry_id: entry, user_id: userId }),
  });
}
