"use server";

import { refresh } from "next/cache";
import { authedAction } from "@/lib/actions";
import { assertPastDay } from "./past-day";
import { SetEnergySchema, SetMoodSchema, SetSleepSchema } from "./schemas";

/** Une humeur par jour : en choisir une autre remplace la précédente. */
export const setMood = authedAction(SetMoodSchema, async ({ date, mood }, { supabase }) => {
  const { error } = await supabase
    .from("daily_checkins")
    .upsert({ checkin_date: date, mood }, { onConflict: "user_id,checkin_date" });
  if (error) throw error;
  refresh();
});

/** Une nuit se note le jour du réveil. */
export const setSleep = authedAction(SetSleepSchema, async ({ date, minutes }, context) => {
  await assertPastDay(context, date);
  const { error } = await context.supabase
    .from("daily_checkins")
    .upsert(
      { checkin_date: date, sleep_minutes: minutes, user_id: context.userId },
      { onConflict: "user_id,checkin_date" },
    );
  if (error) throw error;
  refresh();
});

export const setEnergy = authedAction(SetEnergySchema, async ({ date, energy }, context) => {
  await assertPastDay(context, date);
  const { error } = await context.supabase
    .from("daily_checkins")
    .upsert(
      { checkin_date: date, energy, user_id: context.userId },
      { onConflict: "user_id,checkin_date" },
    );
  if (error) throw error;
  refresh();
});
