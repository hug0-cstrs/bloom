"use server";

import { refresh } from "next/cache";
import { authedAction } from "@/lib/actions";
import { IncrementHabitSchema } from "./schemas";

/** L'addition est faite par la base : deux taps simultanés comptent pour deux. */
export const incrementHabit = authedAction(
  IncrementHabitSchema,
  async ({ id, date, delta }, { supabase }) => {
    const { error } = await supabase.rpc("increment_habit", {
      p_habit_id: id,
      p_date: date,
      p_delta: delta,
    });
    if (error) throw error;
    refresh();
  },
);
