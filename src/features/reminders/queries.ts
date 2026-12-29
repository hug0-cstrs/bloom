import "server-only";
import { requireUser } from "@/lib/auth/session";
import { MOON_TIME, REMINDER_COLUMNS, toReminder } from "./logic";
import {
  LUNAR_PHASES,
  SOURCE_TYPES,
  type MoonReminders,
  type Reminder,
  type SourceType,
} from "./schemas";

export type ReminderOverview = Reminder & { sourceType: SourceType | null };

const isSourceType = (value: string | null): value is SourceType =>
  SOURCE_TYPES.some((type) => type === value);

/** Tous les rappels du compte, sauf ceux de la lune : ils ont leur propre réglage. */
export async function getAllReminders(timeZone: string): Promise<ReminderOverview[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("reminders")
    .select(`${REMINDER_COLUMNS}, source_type`)
    .eq("user_id", userId)
    .neq("kind", "lunar")
    .order("created_at");
  if (error) throw error;
  return data.map((row) => ({
    ...toReminder(row, timeZone),
    sourceType: isSourceType(row.source_type) ? row.source_type : null,
  }));
}

/** Un rappel libre, pour l'ouvrir depuis sa notification. `null` : il n'existe plus. */
export async function getFreeReminder(id: string, timeZone: string): Promise<Reminder | null> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("reminders")
    .select(REMINDER_COLUMNS)
    .eq("id", id)
    .eq("user_id", userId)
    .is("source_id", null)
    .neq("kind", "lunar")
    .maybeSingle();
  if (error) throw error;
  return data && toReminder(data, timeZone);
}

/** Rappels de lune allumés, et leur heure, gardée même quand les deux sont éteints. */
export async function getMoonReminders(): Promise<MoonReminders> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("reminders")
    .select("moon_phase, enabled, time_of_day")
    .eq("user_id", userId)
    .eq("kind", "lunar");
  if (error) throw error;
  return {
    phases: LUNAR_PHASES.filter((phase) =>
      data.some((row) => row.moon_phase === phase && row.enabled),
    ),
    time: data[0]?.time_of_day?.slice(0, 5) ?? MOON_TIME,
  };
}
