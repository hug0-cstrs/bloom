import { addLocalDays, isActiveOn, type LocalDate } from "@/lib/dates";

/** Valeur maximale de `habit_logs.value`. */
export const MAX_VALUE = 10_000;

export function clampValue(value: number): number {
  return Math.min(Math.max(value, 0), MAX_VALUE);
}

/** Vrai quand ce changement fait atteindre l'objectif, pas quand il était déjà atteint. */
export function reachesGoal(value: number, delta: number, target: number): boolean {
  return value < target && value + delta >= target;
}

/** Une journée de l'historique, avec l'objectif qu'elle avait. */
export type DayLog = { value: number; target: number };

export type HabitHistory = {
  /** Objectif actuel : il juge la journée en cours. */
  target: number;
  /** Jours actifs, 1 = lundi ; vide = tous les jours. */
  days: number[];
  /** Premier jour suivi : création de l'habitude ou première saisie. */
  since: LocalDate;
  logs: Record<LocalDate, DayLog>;
};

/** `pending` : la journée en cours, pas encore tenue. `off` : jour non actif ou avant le suivi. */
export type DayStatus = "met" | "missed" | "pending" | "off";

export function dayStatus(habit: HabitHistory, date: LocalDate, today: LocalDate): DayStatus {
  if (date < habit.since || date > today || !isActiveOn(habit.days, date)) return "off";
  const log = habit.logs[date];
  const goal = date === today ? habit.target : (log?.target ?? habit.target);
  if (log && log.value >= goal) return "met";
  return date === today ? "pending" : "missed";
}

/**
 * Jours actifs consécutifs où l'objectif est tenu, en remontant depuis aujourd'hui. Les jours non
 * actifs ne cassent rien ; la journée en cours compte si elle est tenue, sinon elle attend.
 */
export function streak(habit: HabitHistory, today: LocalDate, maxDays = 366): number {
  let count = 0;
  let date = today;
  for (let step = 0; step < maxDays && date >= habit.since; step++) {
    const status = dayStatus(habit, date, today);
    if (status === "missed") break;
    if (status === "met") count++;
    date = addLocalDays(date, -1);
  }
  return count;
}

/** Les `length` derniers jours, du plus ancien à aujourd'hui. */
export function recentDays(
  habit: HabitHistory,
  today: LocalDate,
  length = 7,
): { date: LocalDate; status: DayStatus }[] {
  return Array.from({ length }, (_, index) => {
    const date = addLocalDays(today, index - length + 1);
    return { date, status: dayStatus(habit, date, today) };
  });
}

/** Jours tenus sur les jours jugés ; la journée en cours ne compte que tenue. */
export function successRate(days: { status: DayStatus }[]): { met: number; of: number } {
  const met = days.filter((day) => day.status === "met").length;
  return { met, of: met + days.filter((day) => day.status === "missed").length };
}
