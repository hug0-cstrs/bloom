"use server";

import { refresh } from "next/cache";
import { authedAction } from "@/lib/actions";
import { SetMoodSchema } from "./schemas";

/** Une humeur par jour : en choisir une autre remplace la précédente. */
export const setMood = authedAction(SetMoodSchema, async ({ date, mood }, { supabase }) => {
  const { error } = await supabase
    .from("daily_checkins")
    .upsert({ checkin_date: date, mood }, { onConflict: "user_id,checkin_date" });
  if (error) throw error;
  refresh();
});
