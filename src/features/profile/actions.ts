"use server";

import { z } from "zod";
import { authedAction } from "@/lib/actions";
import { setDeviceTheme } from "@/lib/theme-cookie";
import { THEME_IDS } from "@/lib/themes";

export const updateTheme = authedAction(
  z.object({ theme: z.enum(THEME_IDS) }),
  async ({ theme }, { supabase, userId }) => {
    const { error } = await supabase.from("profiles").update({ theme }).eq("id", userId);
    if (error) throw error;
    await setDeviceTheme(theme);
  },
);
