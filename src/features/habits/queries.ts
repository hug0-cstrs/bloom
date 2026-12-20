import "server-only";
import { requireUser } from "@/lib/auth/session";
import { isActiveOn, type LocalDate } from "@/lib/dates";

export type Habit = {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  unit: string | null;
  target: number;
  value: number;
};

/** Habitudes prévues ce jour-là. `null` si aucune habitude n'a encore été créée. */
export async function getHabits(date: LocalDate): Promise<Habit[] | null> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("habits")
    .select("id, name, icon, color, unit, target_per_day, days_of_week, habit_logs(value)")
    .eq("user_id", userId)
    .is("archived_at", null)
    .eq("habit_logs.log_date", date)
    .order("position")
    .order("created_at");
  if (error) throw error;
  if (data.length === 0) return null;
  return data
    .filter((habit) => isActiveOn(habit.days_of_week, date))
    .map((habit) => ({
      id: habit.id,
      name: habit.name,
      icon: habit.icon,
      color: habit.color,
      unit: habit.unit,
      target: habit.target_per_day,
      value: habit.habit_logs[0]?.value ?? 0,
    }));
}
