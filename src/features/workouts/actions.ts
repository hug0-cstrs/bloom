"use server";

import { refresh } from "next/cache";
import { assertNotFuture } from "@/features/checkins/past-day";
import { ActionError, authedAction } from "@/lib/actions";
import { SaveWorkoutSchema, WorkoutIdSchema } from "./schemas";

/**
 * Crée la séance ou la remplace, exercices compris. La base coche l'habitude Sport du jour.
 * Sert aussi à annuler une suppression.
 */
export const saveWorkout = authedAction(
  SaveWorkoutSchema,
  async ({ id, date, kind, minutes, feeling, note, exercises }, context) => {
    await assertNotFuture(context, date);
    const { error } = await context.supabase.rpc("save_workout", {
      p_id: id,
      p_date: date,
      p_kind: kind,
      // Les types générés ne disent pas qu'un argument accepte `null`.
      p_duration: minutes as number,
      p_feeling: feeling as number,
      p_note: (note || null) as string,
      p_sets: exercises,
    });
    if (error?.code === "54000") {
      throw new ActionError("Tu as déjà 3 000 séances. Supprimes-en une pour en noter une autre.");
    }
    if (error) throw error;
    refresh();
  },
);

/** Supprime la séance. L'habitude reste tenue : aucune fleur du jardin ne se perd. */
export const deleteWorkout = authedAction(WorkoutIdSchema, async ({ id }, { supabase, userId }) => {
  const { error } = await supabase.from("workouts").delete().eq("id", id).eq("user_id", userId);
  if (error) throw error;
  refresh();
});
