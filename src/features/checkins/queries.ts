import "server-only";
import { requireUser } from "@/lib/auth/session";
import type { LocalDate } from "@/lib/dates";
import { toMoodId, type MoodId } from "./moods";

export async function getMood(date: LocalDate): Promise<MoodId | null> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("daily_checkins")
    .select("mood")
    .eq("user_id", userId)
    .eq("checkin_date", date)
    .maybeSingle();
  if (error) throw error;
  return toMoodId(data?.mood);
}
