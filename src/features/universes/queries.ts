import "server-only";
import { requireUser } from "@/lib/auth/session";
import { toAccent, toPicture } from "./look";
import type { UniverseInput } from "./schemas";

export type UniverseSummary = UniverseInput & { id: string; routines: number; habits: number };

/** Univers du compte. Une habitude archivée garde sa place, mais ne compte pas. */
export async function getUniverses(): Promise<UniverseSummary[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("universes")
    .select(
      "id, name, tagline, accent, illustration, universe_items(routine_id, habits(archived_at))",
    )
    .eq("user_id", userId)
    .order("position")
    .order("created_at");
  if (error) throw error;

  return data.map(({ universe_items: items, ...universe }) => ({
    id: universe.id,
    name: universe.name,
    tagline: universe.tagline ?? "",
    accent: toAccent(universe.accent),
    illustration: toPicture(universe.illustration),
    routines: items.filter((item) => item.routine_id !== null).length,
    habits: items.filter((item) => item.habits && item.habits.archived_at === null).length,
  }));
}
