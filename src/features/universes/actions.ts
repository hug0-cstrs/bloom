"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import { SaveUniverseSchema, UniverseIdSchema, UniverseItemsSchema } from "./schemas";

const GONE = "Cet univers n'existe plus.";
const LIMIT = "Tu as déjà 20 univers. Supprimes-en un pour en créer un autre.";

export const saveUniverse = authedAction(
  SaveUniverseSchema,
  async ({ id, keepCover, ...values }, { supabase, userId }): Promise<void> => {
    if (id) {
      const { data, error } = await supabase
        .from("universes")
        .update(keepCover ? values : { ...values, cover_id: null })
        .eq("id", id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new ActionError(GONE);
      refresh();
      return;
    }

    const last = await supabase
      .from("universes")
      .select("position")
      .eq("user_id", userId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (last.error) throw last.error;
    const { error } = await supabase
      .from("universes")
      .insert({ ...values, user_id: userId, position: (last.data?.position ?? -1) + 1 });
    if (error?.code === "54000") throw new ActionError(LIMIT);
    if (error) throw error;
    refresh();
  },
);

/** Remplace en une fois ce que l'univers rassemble. */
export const setUniverseItems = authedAction(
  UniverseItemsSchema,
  async ({ id, routines, habits }, { supabase }): Promise<void> => {
    const { error } = await supabase.rpc("set_universe_items", {
      p_universe_id: id,
      p_routine_ids: routines,
      p_habit_ids: habits,
    });
    if (error?.code === "P0002") throw new ActionError(GONE);
    if (error) throw error;
    refresh();
  },
);

/**
 * Supprime l'univers et ses liens. Ses routines et ses habitudes restent. Pas de `refresh()` :
 * l'écran ouvert est celui de l'univers, il s'afficherait « introuvable » avant de se fermer.
 */
export const deleteUniverse = authedAction(
  UniverseIdSchema,
  async ({ id }, { supabase, userId }): Promise<void> => {
    const { data, error } = await supabase
      .from("universes")
      .delete()
      .eq("id", id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ActionError(GONE);
  },
);
