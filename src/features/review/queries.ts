import "server-only";
import { toMoodId } from "@/features/checkins/moods";
import { requireUser } from "@/lib/auth/session";
import type { LocalDate } from "@/lib/dates";
import type { ReviewDay } from "./logic";

/** Humeur, énergie et sommeil notés ces jours-là. */
export async function getReviewDays(days: LocalDate[]): Promise<ReviewDay[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("daily_checkins")
    .select("checkin_date, mood, energy, sleep_minutes")
    .eq("user_id", userId)
    .gte("checkin_date", days[0]!)
    .lte("checkin_date", days.at(-1)!);
  if (error) throw error;
  return data.map((row) => ({
    date: row.checkin_date,
    mood: toMoodId(row.mood),
    energy: row.energy,
    sleep: row.sleep_minutes,
  }));
}
