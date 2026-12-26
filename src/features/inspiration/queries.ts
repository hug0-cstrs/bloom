import "server-only";
import type { Choice } from "@/components/bloom/choice-list";
import { requireUser } from "@/lib/auth/session";
import type { Inspiration } from "./images";

/**
 * Les inspirations du compte, la plus récente d'abord, et les noms de ses univers. 500 au plus :
 * une seule lecture.
 */
export async function getInspirations(): Promise<{
  inspirations: Inspiration[];
  universes: Choice[];
}> {
  const { supabase, userId } = await requireUser();
  const [inspirations, universes] = await Promise.all([
    supabase
      .from("inspirations")
      .select(
        "id, width, height, quote, author, is_favorite, created_at, universe_items(universe_id)",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id"),
    supabase
      .from("universes")
      .select("id, name, cover_id")
      .eq("user_id", userId)
      .order("position")
      .order("created_at"),
  ]);
  if (inspirations.error) throw inspirations.error;
  if (universes.error) throw universes.error;

  return {
    inspirations: inspirations.data.map(({ id, width, height, quote, author, ...row }) => {
      const common = {
        id,
        createdAt: row.created_at,
        favorite: row.is_favorite,
        universes: row.universe_items.map((item) => item.universe_id),
        covers: universes.data.flatMap((universe) => (universe.cover_id === id ? universe.id : [])),
      };
      return quote === null
        ? // La base l'impose : sans citation, les dimensions sont là.
          { ...common, kind: "image", width: width!, height: height! }
        : { ...common, kind: "quote", quote, author: author ?? "" };
    }),
    universes: universes.data.map(({ id, name }) => ({ id, name })),
  };
}
