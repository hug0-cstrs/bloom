import "server-only";
import { requireUser } from "@/lib/auth/session";
import { REMINDER_COLUMNS, toReminder } from "./logic";
import { SOURCE_TYPES, type Reminder, type SourceType } from "./schemas";

export type ReminderOverview = Reminder & { sourceType: SourceType | null };

const isSourceType = (value: string | null): value is SourceType =>
  SOURCE_TYPES.some((type) => type === value);

/** Tous les rappels du compte, pour la page « Rappels et notifications ». */
export async function getAllReminders(timeZone: string): Promise<ReminderOverview[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("reminders")
    .select(`${REMINDER_COLUMNS}, source_type`)
    .eq("user_id", userId)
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
    .maybeSingle();
  if (error) throw error;
  return data && toReminder(data, timeZone);
}
