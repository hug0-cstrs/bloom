import { keepJournalOpen } from "@/features/journal/lock";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

const answer = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store, private" } });

/**
 * L'app est toujours affichée : l'ouverture du journal est prolongée (D44). Une route plutôt
 * qu'une Server Action, qui ferait relire toute la page chaque minute. 409 : rien n'est ouvert.
 */
export async function POST() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims.sub) return answer(401);
    return answer((await keepJournalOpen(supabase)) ? 204 : 409);
  } catch (error) {
    logError("Keeping the journal open failed", error);
    return answer(500);
  }
}
