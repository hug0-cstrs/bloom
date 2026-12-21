"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction, type ActionContext } from "@/lib/actions";
import { addLocalDays, todayLocal, type LocalDate } from "@/lib/dates";
import { SetEnergySchema, SetMoodSchema, SetSleepSchema } from "./schemas";

/** Une humeur par jour : en choisir une autre remplace la précédente. */
export const setMood = authedAction(SetMoodSchema, async ({ date, mood }, { supabase }) => {
  const { error } = await supabase
    .from("daily_checkins")
    .upsert({ checkin_date: date, mood }, { onConflict: "user_id,checkin_date" });
  if (error) throw error;
  refresh();
});

/** Le passé se complète jusqu'à un an en arrière ; l'avenir ne se note pas. */
async function assertPastDay({ supabase, userId }: ActionContext, date: LocalDate) {
  const { data, error } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", userId)
    .single();
  if (error) throw error;
  const today = todayLocal(data.timezone);
  if (date > today || date < addLocalDays(today, -366)) {
    throw new ActionError("Cette journée ne peut pas être notée.");
  }
}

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
