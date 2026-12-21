"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { ActionError, authedAction } from "@/lib/actions";
import { setDeviceTheme } from "@/lib/theme-cookie";
import { THEME_IDS } from "@/lib/themes";
import { DisplayNameSchema, TimeZoneSchema } from "./schemas";

export const updateTheme = authedAction(
  z.object({ theme: z.enum(THEME_IDS) }),
  async ({ theme }, { supabase, userId }) => {
    const { error } = await supabase.from("profiles").update({ theme }).eq("id", userId);
    if (error) throw error;
    await setDeviceTheme(theme);
  },
);

export const updateDisplayName = authedAction(
  DisplayNameSchema,
  async ({ displayName }, { supabase, userId }) => {
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: displayName })
      .eq("id", userId);
    if (error) throw error;
    refresh();
  },
);

/**
 * Le fuseau fixe ce qu'est « aujourd'hui ». Les rappels le suivent : la base
 * recalcule alors leur prochain envoi (trigger `reminders_next_fire`).
 */
export const updateTimeZone = authedAction(
  TimeZoneSchema,
  async ({ timeZone }, { supabase, userId }) => {
    const { error } = await supabase
      .from("profiles")
      .update({ timezone: timeZone })
      .eq("id", userId);
    // Fuseau connu du navigateur mais pas de Postgres (contrainte `profiles_timezone_valid`).
    if (error?.code === "23514")
      throw new ActionError("Ce fuseau horaire n'est pas pris en charge.");
    if (error) throw error;

    const { error: remindersError } = await supabase
      .from("reminders")
      .update({ timezone: timeZone })
      .eq("user_id", userId)
      .neq("timezone", timeZone);
    if (remindersError) throw remindersError;
    refresh();
  },
);
