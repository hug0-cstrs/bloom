import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth/session";
import { weekDays, type LocalDate } from "@/lib/dates";
import { gardenWeek, type GardenDay, type GardenWeek } from "./logic";

/** Les 7 jours de la semaine de `date`, du lundi au dimanche. La base juge chaque journée. */
export const getGardenDays = cache(async (date: LocalDate): Promise<GardenDay[]> => {
  const { supabase, userId } = await requireUser();
  const week = weekDays(date);
  const { data, error } = await supabase.rpc("garden_days", {
    p_user: userId,
    p_from: week[0]!,
    p_to: week[6]!,
  });
  if (error) throw error;
  return data.map(({ day, planned, met, bloomed }) => ({ date: day, planned, met, bloomed }));
});

export async function getGarden(today: LocalDate): Promise<GardenWeek> {
  return gardenWeek(await getGardenDays(today), today);
}
