"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import { SaveUniverseSchema, UniverseIdSchema } from "./schemas";

const GONE = "Cet univers n'existe plus.";
const LIMIT = "Tu as déjà 20 univers. Supprimes-en un pour en créer un autre.";

export const saveUniverse = authedAction(
  SaveUniverseSchema,
  async ({ id, ...values }, { supabase, userId }): Promise<void> => {
    if (id) {
      const { data, error } = await supabase
        .from("universes")
        .update(values)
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

/** Supprime l'univers et ses liens. Ses routines et ses habitudes restent. */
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
    refresh();
  },
);
