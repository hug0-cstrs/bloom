"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import { addLocalDays, todayLocal } from "@/lib/dates";
import { DeleteRoutineSchema, SaveRoutineSchema, SetProgressSchema } from "./schemas";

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
        opens: step.opens,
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

/**
 * Enregistre la progression du jour, en valeur absolue : un envoi perdu est rattrapé par le
 * suivant. La journée vient de l'écran ouvert ; seule celle d'aujourd'hui ou d'hier est acceptée,
 * pour une routine commencée avant minuit.
 */
export const setRoutineProgress = authedAction(
  SetProgressSchema,
  async ({ routineId, date, stepsDone }, { supabase, userId }) => {
    const profile = await supabase.from("profiles").select("timezone").eq("id", userId).single();
    if (profile.error) throw profile.error;
    const today = todayLocal(profile.data.timezone);
    if (date !== today && date !== addLocalDays(today, -1)) {
      throw new ActionError("Cette journée est terminée. Rouvre la routine pour continuer.");
    }

    const { error } = await supabase
      .from("routine_completions")
      .upsert(
        { routine_id: routineId, completed_on: date, steps_done: stepsDone, user_id: userId },
        { onConflict: "routine_id,completed_on" },
      );
    // Clé étrangère : la routine a été supprimée entre-temps.
    if (error?.code === "23503") throw new ActionError(GONE);
    if (error) throw error;
    refresh();
  },
);
