import "server-only";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { toAccent, toPicture } from "./look";
import type { UniverseDraft } from "./schemas";

type Universe = UniverseDraft & { id: string };
export type UniverseSummary = Universe & {
  routines: number;
  habits: number;
  inspirations: number;
  /** Ses dernières images, trois au plus. */
  latest: string[];
};

/** Univers du compte. Une habitude archivée garde sa place, mais ne compte pas. */
export async function getUniverses(): Promise<UniverseSummary[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("universes")
    .select(
      "id, name, tagline, accent, illustration, cover_id, universe_items(routine_id, inspiration_id, habits(archived_at), inspirations(width, created_at))",
    )
    .eq("user_id", userId)
    .order("position")
    .order("created_at");
  if (error) throw error;

  return data.map(({ universe_items: items, ...universe }) => {
    const inspirations = items.flatMap(({ inspiration_id: id, inspirations: row }) =>
      id && row ? [{ id, ...row }] : [],
    );
    return {
      ...toUniverse(universe),
      routines: items.filter((item) => item.routine_id !== null).length,
      habits: items.filter((item) => item.habits && item.habits.archived_at === null).length,
      inspirations: inspirations.length,
      latest: inspirations
        // Une citation n'a pas de dimensions.
        .filter(({ width }) => width !== null)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 3)
        .map(({ id }) => id),
    };
  });
}

/** Un univers et ce qu'il rassemble, habitudes archivées comprises. `null` s'il n'existe plus. */
export async function getUniverse(
  id: string,
): Promise<{ universe: Universe; routineIds: string[]; habitIds: string[] } | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("universes")
    .select(
      "id, name, tagline, accent, illustration, cover_id, universe_items(routine_id, habit_id)",
    )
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
  cover_id: string | null;
}): Universe {
  return {
    id: row.id,
    name: row.name,
    tagline: row.tagline ?? "",
    accent: toAccent(row.accent),
    illustration: toPicture(row.illustration),
    cover: row.cover_id,
  };
}
