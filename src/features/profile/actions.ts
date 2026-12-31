"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { ActionError, authedAction } from "@/lib/actions";
import { toThemeChoice } from "@/lib/theme-choice";
import { setDeviceChoice } from "@/lib/theme-cookie";
import { THEME_IDS } from "@/lib/themes";
import { BirthDateSchema, DisplayNameSchema, TimeZoneSchema } from "./schemas";

/** Ce que le cookie du thème recopie. */
const CHOICE = "theme, auto_night, timezone";

/** Seul le réglage touché est envoyé : l'autre a pu changer depuis un autre appareil. */
export const updateTheme = authedAction(
  z.union([z.object({ theme: z.enum(THEME_IDS) }), z.object({ autoNight: z.boolean() })]),
  async (change, { supabase, userId }) => {
    const { data, error } = await supabase
      .from("profiles")
      .update("theme" in change ? { theme: change.theme } : { auto_night: change.autoNight })
      .eq("id", userId)
      .select(CHOICE)
      .single();
    if (error) throw error;
    await setDeviceChoice(toThemeChoice(data));
  },
);

/** Recopie sur cet appareil un thème choisi depuis un autre. */
export const syncTheme = authedAction(z.object({}), async (_input, { supabase, userId }) => {
  const { data, error } = await supabase.from("profiles").select(CHOICE).eq("id", userId).single();
  if (error) throw error;
  await setDeviceChoice(toThemeChoice(data));
});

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

/** Facultative : elle ne sert qu'à trouver son signe dans le grimoire. `null` l'efface. */
export const updateBirthDate = authedAction(
  BirthDateSchema,
  async ({ birthDate }, { supabase, userId }) => {
    const { error } = await supabase
      .from("profiles")
      .update({ birth_date: birthDate })
      .eq("id", userId);
    if (error) throw error;
    refresh();
  },
);

/**
 * Le fuseau fixe ce qu'est « aujourd'hui ». Les rappels le suivent : la base
 * recalcule alors leur prochain envoi (trigger `reminders_next_fire`). La nuit automatique aussi.
 */
export const updateTimeZone = authedAction(
  TimeZoneSchema,
  async ({ timeZone }, { supabase, userId }) => {
    const { data, error } = await supabase
      .from("profiles")
      .update({ timezone: timeZone })
      .eq("id", userId)
      .select(CHOICE)
      .single();
    // Fuseau connu du navigateur mais pas de Postgres (contrainte `profiles_timezone_valid`).
    if (error?.code === "23514")
      throw new ActionError("Ce fuseau horaire n'est pas pris en charge.");
    if (error) throw error;
    await setDeviceChoice(toThemeChoice(data));

    const { error: remindersError } = await supabase
      .from("reminders")
      .update({ timezone: timeZone })
      .eq("user_id", userId)
      .neq("timezone", timeZone);
    if (remindersError) throw remindersError;
    refresh();
  },
);
