import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth/session";
import { DEFAULT_TIMEZONE } from "@/lib/dates";
import { toThemeId } from "@/lib/themes";

export const getProfile = cache(async () => {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, theme, timezone, city, city_lat, city_lon")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  const { city, city_lat, city_lon } = data ?? {};
  return {
    name: data?.display_name ?? "",
    theme: toThemeId(data?.theme),
    timeZone: data?.timezone ?? DEFAULT_TIMEZONE,
    /** Ville facultative de la météo, avec sa position arrondie. */
    city:
      city && city_lat != null && city_lon != null
        ? { name: city, latitude: city_lat, longitude: city_lon }
        : null,
  };
});
