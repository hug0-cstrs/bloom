import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth/session";
import { DEFAULT_TIMEZONE } from "@/lib/dates";
import { toThemeId } from "@/lib/themes";

export const getProfile = cache(async () => {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, theme, timezone")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return {
    name: data?.display_name ?? "",
    theme: toThemeId(data?.theme),
    timeZone: data?.timezone ?? DEFAULT_TIMEZONE,
  };
});
