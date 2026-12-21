import "server-only";
import { requireUser } from "@/lib/auth/session";
import type { Checkin, TrackedHabit, TrackingData } from "./logic";
import type { Period } from "./period";

/** Relevés et habitudes suivies (eau, sport) d'une période, en deux requêtes. */
export async function getTracking(period: Period): Promise<TrackingData> {
  const { supabase, userId } = await requireUser();
  const first = period.days[0]!;
  const last = period.days.at(-1)!;
  const [checkins, habits] = await Promise.all([
    supabase
      .from("daily_checkins")
      .select("checkin_date, energy, sleep_minutes")
      .eq("user_id", userId)
      .gte("checkin_date", first)
      .lte("checkin_date", last),
    supabase
      .from("habits")
      .select(
        "id, name, unit, metric, target_per_day, days_of_week, habit_logs(log_date, value, target)",
      )
      .eq("user_id", userId)
      .in("metric", ["water", "sport"])
      .is("archived_at", null)
      .gte("habit_logs.log_date", first)
      .lte("habit_logs.log_date", last),
  ]);
  if (checkins.error) throw checkins.error;
  if (habits.error) throw habits.error;

  const tracked = (metric: string): TrackedHabit | null => {
    const habit = habits.data.find((item) => item.metric === metric);
    if (!habit) return null;
    return {
      id: habit.id,
      name: habit.name,
      unit: habit.unit,
      target: habit.target_per_day,
      days: habit.days_of_week,
      logs: Object.fromEntries(
        habit.habit_logs.map((log) => [log.log_date, { value: log.value, target: log.target }]),
      ),
    };
  };

  return {
    checkins: Object.fromEntries(
      checkins.data.map((row): [string, Checkin] => [
        row.checkin_date,
        { energy: row.energy, sleep: row.sleep_minutes },
      ]),
    ),
    water: tracked("water"),
    sport: tracked("sport"),
  };
}
