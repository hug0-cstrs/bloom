"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import { MAX_CHORES } from "./logic";
import { ChoreIdSchema, DoneChoreSchema, SaveChoreSchema } from "./schemas";

/** Crée la tâche ou la modifie, sans toucher au jour où elle a été faite. Sert aussi à annuler. */
export const saveChore = authedAction(
  SaveChoreSchema,
  async ({ id, title, every, lastDoneOn, createdAt }, { supabase, userId }): Promise<void> => {
    const { error } = await supabase.from("chores").upsert({
      id,
      user_id: userId,
      title,
      every,
      ...(lastDoneOn !== undefined && { last_done_on: lastDoneOn }),
      ...(createdAt !== undefined && { created_at: createdAt }),
    });
    if (error?.code === "54000") {
      throw new ActionError(
        `Tu as déjà ${MAX_CHORES} tâches. Supprimes-en une pour en ajouter une autre.`,
      );
    }
    if (error) throw error;
    refresh();
  },
);

export const setChoreDone = authedAction(
  DoneChoreSchema,
  async ({ id, doneOn }, { supabase, userId }): Promise<void> => {
    const { data, error } = await supabase
      .from("chores")
      .update({ last_done_on: doneOn })
      .eq("id", id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ActionError("Cette tâche n'existe plus.");
    refresh();
  },
);

export const deleteChore = authedAction(
  ChoreIdSchema,
  async ({ id }, { supabase, userId }): Promise<void> => {
    const { error } = await supabase.from("chores").delete().eq("id", id).eq("user_id", userId);
    if (error) throw error;
    refresh();
  },
);
