import type { Kind } from "@/features/workouts/logic";
import { isActiveOn, type LocalDate } from "@/lib/dates";
import type { Period } from "./period";

export type Checkin = { energy: number | null; sleep: number | null };

/** Une habitude suivie (eau ou sport), avec ses saisies de la période. */
export type TrackedHabit = {
  id: string;
  name: string;
  unit: string | null;
  target: number;
  days: number[];
  logs: Record<LocalDate, { value: number; target: number }>;
};

export type TrackedWorkout = { date: LocalDate; kind: Kind; minutes: number | null };

export type TrackingData = {
  checkins: Record<LocalDate, Checkin>;
  water: TrackedHabit | null;
  sport: TrackedHabit | null;
  /** Séances notées dans la période, la plus récente en premier. */
  workouts: TrackedWorkout[];
};

const NBSP = "\u00a0";

/** « 7 h 20 », « 8 h » */
export function formatSleep(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}${NBSP}h${NBSP}${String(rest).padStart(2, "0")}` : `${hours}${NBSP}h`;
}

const average = (values: number[]) =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

/** Valeur de chaque jour de la période, `null` quand rien n'est noté (ou à venir). */
export function series<T>(period: Period, read: (day: LocalDate) => T | null): (T | null)[] {
  return period.days.map((day) => (day <= period.past.at(-1)! ? read(day) : null));
}

export function sleepSummary(period: Period, checkins: Record<LocalDate, Checkin>) {
  const values = series(period, (day) => checkins[day]?.sleep ?? null);
  const known = values.filter((value): value is number => value !== null);
  const mean = average(known);
  return { values, average: mean === null ? null : Math.round(mean), nights: known.length };
}

export function sleepMood(minutes: number): string {
  if (minutes >= 7 * 60) return "Moyenne douce";
  if (minutes >= 6 * 60) return "Des nuits à choyer";
  return "Des nuits trop courtes";
}

export const ENERGY_LABELS: Record<number, string> = {
  1: "Batterie à plat",
  2: "Tout en douceur",
  3: "Équilibre tranquille",
  4: "Lumière stable",
  5: "Pleine lumière",
};

export function energySummary(period: Period, checkins: Record<LocalDate, Checkin>) {
  const known = period.past.flatMap((day) => checkins[day]?.energy ?? []);
  const mean = average(known);
  return { average: mean === null ? null : Math.round(mean * 10) / 10, days: known.length };
}

/** Objectif d'un jour : celui de sa saisie, sinon l'objectif actuel. */
const goalOn = (habit: TrackedHabit, day: LocalDate) => habit.logs[day]?.target ?? habit.target;
const valueOn = (habit: TrackedHabit, day: LocalDate) => habit.logs[day]?.value ?? 0;

export function waterSummary(period: Period, water: TrackedHabit) {
  const values = series(period, (day) => valueOn(water, day));
  const mean = average(period.past.map((day) => valueOn(water, day)));
  return {
    values,
    average: mean === null ? 0 : Math.round(mean * 10) / 10,
    atGoal: period.past.filter((day) => valueOn(water, day) >= goalOn(water, day)).length,
    days: period.past.length,
  };
}

/**
 * Séances de la période : les jours où l'habitude Sport est tenue, plus celles notées ces jours-là
 * au-delà de la première ou un jour où elle ne l'est pas. Prévues : ses jours actifs.
 */
export function sportSummary(
  period: Period,
  sport: TrackedHabit | null,
  workouts: TrackedWorkout[],
) {
  const sessions = period.past.reduce((total, day) => {
    const log = sport?.logs[day];
    const held = log !== undefined && log.value >= log.target;
    const noted = workouts.filter(({ date }) => date === day).length;
    return total + Math.max(noted, held ? 1 : 0);
  }, 0);
  const planned = sport ? period.days.filter((day) => isActiveOn(sport.days, day)).length : 0;
  return { sessions, planned };
}

export const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;
