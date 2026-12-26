import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth/session";
import { z } from "zod";
import { addLocalDays, isActiveOn, toLocalDate, type LocalDate } from "@/lib/dates";
import { HABIT_COLORS, isIconName } from "./icons";
import { recentDays, streak, successRate, type DayStatus, type HabitHistory } from "./logic";
import type { HabitInput } from "./schemas";

export type Habit = {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  unit: string | null;
  target: number;
  value: number;
  /** L'hydratation, que l'ajout rapide incrémente en un tap. */
  isWater: boolean;
};

export type PlannedHabit = Habit & { planned: boolean };

/** Toutes les habitudes actives. `planned` : prévue ce jour-là. */
export const getActiveHabits = cache(async (date: LocalDate): Promise<PlannedHabit[]> => {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("habits")
    .select("id, name, icon, color, unit, metric, target_per_day, days_of_week, habit_logs(value)")
    .eq("user_id", userId)
    .is("archived_at", null)
    .eq("habit_logs.log_date", date)
    .order("position")
    .order("created_at");
  if (error) throw error;
  return data.map((habit) => ({
    id: habit.id,
    name: habit.name,
    icon: habit.icon,
    color: habit.color,
    unit: habit.unit,
    target: habit.target_per_day,
    value: habit.habit_logs[0]?.value ?? 0,
    isWater: habit.metric === "water",
    planned: isActiveOn(habit.days_of_week, date),
  }));
});

/** Habitudes prévues ce jour-là. `null` si aucune habitude n'a encore été créée. */
export async function getHabits(date: LocalDate): Promise<Habit[] | null> {
  const habits = await getActiveHabits(date);
  return habits.length > 0 ? habits.filter((habit) => habit.planned) : null;
}

/** Jours d'historique lus pour les séries : au-delà, la série affichée plafonne. */
const HISTORY_DAYS = 366;

export type HabitSummary = {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  streak: number;
  week: { date: LocalDate; status: DayStatus }[];
  met: number;
  of: number;
};

export type ArchivedHabit = { id: string; name: string; icon: string | null };

/** Habitudes actives avec leur série et leurs 7 derniers jours, puis les archivées. */
export async function getHabitOverview(
  today: LocalDate,
  timeZone: string,
): Promise<{ active: HabitSummary[]; archived: ArchivedHabit[] }> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("habits")
    .select(
      "id, name, icon, color, target_per_day, days_of_week, created_at, archived_at, habit_logs(log_date, value, target)",
    )
    .eq("user_id", userId)
    .gte("habit_logs.log_date", addLocalDays(today, -HISTORY_DAYS))
    .lte("habit_logs.log_date", today)
    .order("position")
    .order("created_at");
  if (error) throw error;

  const active: HabitSummary[] = [];
  const archived: ArchivedHabit[] = [];
  for (const habit of data) {
    if (habit.archived_at) {
      archived.push({ id: habit.id, name: habit.name, icon: habit.icon });
      continue;
    }
    const created = toLocalDate(habit.created_at, timeZone);
    const history: HabitHistory = {
      target: habit.target_per_day,
      days: habit.days_of_week,
      // Une saisie antérieure à la création (import, démo) compte aussi.
      since: habit.habit_logs.reduce(
        (first, log) => (log.log_date < first ? log.log_date : first),
        created,
      ),
      logs: Object.fromEntries(
        habit.habit_logs.map((log) => [log.log_date, { value: log.value, target: log.target }]),
      ),
    };
    const week = recentDays(history, today);
    active.push({
      id: habit.id,
      name: habit.name,
      icon: habit.icon,
      color: habit.color,
      streak: streak(history, today, HISTORY_DAYS),
      week,
      ...successRate(week),
    });
  }
  return { active, archived };
}

/** Une habitude à modifier, active ou archivée. `null` si elle n'existe plus. */
export async function getHabitInput(
  id: string,
): Promise<(HabitInput & { id: string; archived: boolean; isWater: boolean }) | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("habits")
    .select("id, name, icon, color, target_per_day, unit, days_of_week, metric, archived_at")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    icon: isIconName(data.icon) ? data.icon : "sprout",
    color: HABIT_COLORS.find((color) => color.name === data.color)?.name ?? "lavender",
    target: data.target_per_day,
    unit: data.unit ?? "",
    days: data.days_of_week,
    sport: data.metric === "sport",
    archived: data.archived_at !== null,
    isWater: data.metric === "water",
  };
}
