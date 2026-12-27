"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction, type ActionContext } from "@/lib/actions";
import { HabitIdSchema, IncrementHabitSchema, SaveHabitSchema } from "./schemas";

const GONE = "Cette habitude n'existe plus.";

/** L'addition est faite par la base : deux taps simultanés comptent pour deux. */
export const incrementHabit = authedAction(
  IncrementHabitSchema,
  async ({ id, date, delta, goal, tap }, { supabase, userId }): Promise<{ bloomed: boolean }> => {
    const { error } = await supabase.rpc("increment_habit", {
      p_habit_id: id,
      p_date: date,
      p_delta: delta,
      p_tap: tap,
    });
    // Supprimée depuis un autre appareil.
    if (error?.code === "23503") throw new ActionError(GONE);
    if (error) throw error;
    refresh();
    if (!goal) return { bloomed: false };
    // Le geste est déjà enregistré : une lecture ratée ne change que la phrase affichée.
    const bloom = await supabase
      .from("garden_blooms")
      .select("id")
      .eq("user_id", userId)
      .eq("bloomed_on", date)
      .maybeSingle();
    return { bloomed: Boolean(bloom.data) };
  },
);

const LIMIT = "Tu as déjà 50 habitudes actives. Archive celles qui ne te servent plus.";

export const saveHabit = authedAction(
  SaveHabitSchema,
  async (
    { id, name, icon, color, target, unit, days, sport },
    { supabase, userId },
  ): Promise<string> => {
    const values = {
      name,
      icon,
      color,
      target_per_day: target,
      unit,
      days_of_week: days,
      ...(sport && { metric: "sport" }),
    };
    // Une seule habitude compte pour le sport : la nouvelle prend la place de l'ancienne.
    if (sport) {
      let previous = supabase
        .from("habits")
        .update({ metric: null })
        .eq("user_id", userId)
        .eq("metric", "sport");
      if (id) previous = previous.neq("id", id);
      const { error } = await previous;
      if (error) throw error;
    }
    if (id) {
      const { data, error } = await supabase
        .from("habits")
        .update(values)
        .eq("id", id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new ActionError(GONE);
      if (!sport) {
        const cleared = await supabase
          .from("habits")
          .update({ metric: null })
          .eq("id", id)
          .eq("user_id", userId)
          .eq("metric", "sport");
        if (cleared.error) throw cleared.error;
      }
      refresh();
      return data.id;
    }

    const last = await supabase
      .from("habits")
      .select("position")
      .eq("user_id", userId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (last.error) throw last.error;
    const { data, error } = await supabase
      .from("habits")
      .insert({ ...values, user_id: userId, position: (last.data?.position ?? -1) + 1 })
      .select("id")
      .single();
    if (error?.code === "54000") throw new ActionError(LIMIT);
    if (error) throw error;
    refresh();
    return data.id;
  },
);

/** Archiver garde l'historique ; réactiver remet l'habitude dans la journée. */
async function setArchived(
  { supabase, userId }: ActionContext,
  id: string,
  archived: boolean,
): Promise<void> {
  const { data, error } = await supabase
    .from("habits")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();
  if (error?.code === "54000") throw new ActionError(LIMIT);
  // Index unique : une seule habitude d'hydratation active.
  if (error?.code === "23505") {
    throw new ActionError("Une habitude d'hydratation est déjà active. Archive-la d'abord.");
  }
  if (error) throw error;
  if (!data) throw new ActionError(GONE);
  refresh();
}

export const archiveHabit = authedAction(HabitIdSchema, ({ id }, context) =>
  setArchived(context, id, true),
);

export const restoreHabit = authedAction(HabitIdSchema, ({ id }, context) =>
  setArchived(context, id, false),
);

/** Supprime l'habitude et tout son historique. */
export const deleteHabit = authedAction(HabitIdSchema, async ({ id }, { supabase, userId }) => {
  const { data, error } = await supabase
    .from("habits")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ActionError(GONE);
  refresh();
});
