import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth/session";
import { weekDays, type LocalDate } from "@/lib/dates";
import { gardenWeek, type GardenWeek } from "./logic";

/** Le jardin de la semaine de `today`, du lundi au dimanche. La base juge chaque journée. */
export const getGarden = cache(async (today: LocalDate): Promise<GardenWeek> => {
  const { supabase, userId } = await requireUser();
  const week = weekDays(today);
  const { data, error } = await supabase.rpc("garden_days", {
    p_user: userId,
    p_from: week[0]!,
    p_to: week[6]!,
  });
  if (error) throw error;
  return gardenWeek(
    data.map(({ day, planned, met, bloomed }) => ({ date: day, planned, met, bloomed })),
    today,
  );
});
