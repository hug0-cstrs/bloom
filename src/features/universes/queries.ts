import "server-only";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { toAccent, toPicture } from "./look";
import type { UniverseInput } from "./schemas";

type Universe = UniverseInput & { id: string };
export type UniverseSummary = Universe & { routines: number; habits: number };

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
    ...toUniverse(universe),
    routines: items.filter((item) => item.routine_id !== null).length,
    habits: items.filter((item) => item.habits && item.habits.archived_at === null).length,
  }));
}

/** Un univers et ce qu'il rassemble, habitudes archivées comprises. `null` s'il n'existe plus. */
export async function getUniverse(
  id: string,
): Promise<{ universe: Universe; routineIds: string[]; habitIds: string[] } | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("universes")
    .select("id, name, tagline, accent, illustration, universe_items(routine_id, habit_id)")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    universe: toUniverse(data),
    routineIds: data.universe_items.flatMap((item) => item.routine_id ?? []),
    habitIds: data.universe_items.flatMap((item) => item.habit_id ?? []),
  };
}

function toUniverse(row: {
  id: string;
  name: string;
  tagline: string | null;
  accent: string;
  illustration: string;
}): Universe {
  return {
    id: row.id,
    name: row.name,
    tagline: row.tagline ?? "",
    accent: toAccent(row.accent),
    illustration: toPicture(row.illustration),
  };
}
