import "server-only";
import { requireUser } from "@/lib/auth/session";
import type { InspirationImage } from "./images";

/** Toutes les images du compte, la plus récente d'abord. 500 au plus : une seule lecture. */
export async function getImages(): Promise<InspirationImage[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("inspirations")
    .select("id, width, height, created_at")
    .eq("user_id", userId)
    .is("quote", null)
    .order("created_at", { ascending: false })
    .order("id");
  if (error) throw error;
  return data.map(({ id, width, height, created_at }) => ({
    id,
    // La base l'impose : sans citation, les dimensions sont là.
    width: width!,
    height: height!,
    createdAt: created_at,
  }));
}
