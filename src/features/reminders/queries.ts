import "server-only";
import { requireUser } from "@/lib/auth/session";
import { describeSchedule, scheduleOf } from "./logic";
import { SOURCE_TYPES, type SourceType } from "./schemas";

export type ReminderOverview = {
  id: string;
  title: string;
  enabled: boolean;
  /** « Chaque jour à 7 h 30 », déjà dans le fuseau de l'utilisatrice. */
  when: string;
  sourceType: SourceType | null;
};

const isSourceType = (value: string | null): value is SourceType =>
  SOURCE_TYPES.some((type) => type === value);

/** Tous les rappels du compte, pour la page « Rappels et notifications ». */
export async function getAllReminders(timeZone: string): Promise<ReminderOverview[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("reminders")
    .select(
      "id, title, enabled, kind, fire_at, time_of_day, days_of_week, interval_minutes, window_start, window_end, source_type",
    )
    .eq("user_id", userId)
    .order("created_at");
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    enabled: row.enabled,
    when: describeSchedule(scheduleOf(row, timeZone)),
    sourceType: isSourceType(row.source_type) ? row.source_type : null,
  }));
}
