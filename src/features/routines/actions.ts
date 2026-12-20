"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import { DeleteRoutineSchema, SaveRoutineSchema } from "./schemas";

const GONE = "Cette routine n'existe plus.";

/** La routine et ses étapes, en une fois : la base n'enregistre rien si une partie échoue. */
export const saveRoutine = authedAction(
  SaveRoutineSchema,
  async (routine, { supabase }): Promise<string> => {
    const { data, error } = await supabase.rpc("save_routine", {
      p_id: routine.id ?? undefined,
      p_name: routine.name,
      p_moment: routine.moment,
      p_scheduled_time: routine.scheduledTime ?? undefined,
      p_days: routine.days,
      p_steps: routine.steps.map((step) => ({
        title: step.title,
        description: step.description,
        duration_minutes: step.durationMinutes,
      })),
    });
    if (error?.code === "P0002") throw new ActionError(GONE);
    if (error?.code === "54000") {
      throw new ActionError("Tu as déjà 50 routines. Supprime celles qui ne te servent plus.");
    }
    if (error) throw error;
    refresh();
    return data;
  },
);

export const deleteRoutine = authedAction(
  DeleteRoutineSchema,
  async ({ id }, { supabase, userId }) => {
    const { data, error } = await supabase
      .from("routines")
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
