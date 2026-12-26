import type { IllustrationName } from "@/components/bloom/illustration";
import { addLocalDays, localHour, weekDays, WEEKDAYS, type LocalDate } from "@/lib/dates";
import type { Moment, StepGuide } from "./schemas";

export type RoutineMoment = "matin" | "soir";

/** Routine à proposer : celle du matin de 5 h à 12 h, celle du soir dès 18 h, sinon aucune. */
export function routineMoment(instant: Date, timeZone: string): RoutineMoment | null {
  const hour = localHour(instant, timeZone);
  if (hour >= 18) return "soir";
  return hour >= 5 && hour < 12 ? "matin" : null;
}

export const MOMENT_LABELS: Record<Moment, string> = {
  matin: "Matin",
  soir: "Soir",
  sport: "Sport",
  skincare: "Skincare",
  sunday_reset: "Sunday Reset",
  autre: "Autre",
};

export const MOMENT_ILLUSTRATIONS: Record<Moment, IllustrationName> = {
  matin: "routine-matin",
  soir: "routine-soir",
  sport: "routine-sport",
  skincare: "routine-skincare",
  sunday_reset: "routine-sunday-reset",
  autre: "jardin-fleurs",
};

/**
 * Dit dans le formulaire ce qu'une étape ouvre, même une fois renommée. « Ménage express » n'a pas
 * encore de contenu : elle se coche simplement, jusqu'à M13.4.
 */
export const GUIDE_HINTS: Partial<Record<StepGuide, string>> = {
  review: "Cette étape montre le bilan de ta semaine.",
  meals: "Cette étape montre tes repas de la semaine.",
  planning: "Cette étape montre ta semaine à venir.",
  intention: "Cette étape garde tes intentions dans ton journal.",
};

/**
 * Semaine racontée et jours à préparer. Du jeudi au dimanche : la semaine en cours, puis la
 * suivante. Du lundi au mercredi, le Sunday Reset est en retard : la semaine passée, puis celle-ci.
 */
export function resetWeeks(date: LocalDate): { told: LocalDate[]; ahead: LocalDate[] } {
  const told = weekDays(addLocalDays(date, -3));
  return { told, ahead: told.map((day) => addLocalDays(day, 7)).filter((day) => day >= date) };
}

/** Durée totale des étapes chronométrées. */
export function totalMinutes(steps: { durationMinutes: number | null }[]): number {
  return steps.reduce((sum, { durationMinutes }) => sum + (durationMinutes ?? 0), 0);
}

const NBSP = "\u00a0";

/** « 5 min », « 1 h », « 1 h 05 », avec des espaces insécables : une durée ne se coupe pas. */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}${NBSP}min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)}${NBSP}h${rest ? `${NBSP}${String(rest).padStart(2, "0")}` : ""}`;
}

/** Jours d'une routine, en clair. Vide ou complet : tous les jours. */
export function formatDays(days: number[]): string {
  const set = new Set(days);
  if (set.size === 0 || set.size === 7) return "Tous les jours";
  const key = [...set].sort((a, b) => a - b).join();
  if (key === "1,2,3,4,5") return "En semaine";
  if (key === "6,7") return "Le week-end";
  const names = WEEKDAYS.filter(({ day }) => set.has(day)).map(({ name }) => name);
  if (names.length === 1) return `Chaque ${names[0]}`;
  const text = names.map((name) => `${name.slice(0, 3)}.`).join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** « 6 étapes · 20 min · Chaque dimanche » : la durée et les jours seulement s'ils disent quelque chose. */
export function routineDetail(steps: number, minutes: number, days: number[]): string {
  const parts = [`${steps}${NBSP}étape${steps > 1 ? "s" : ""}`];
  if (minutes > 0) parts.push(formatMinutes(minutes));
  const when = formatDays(days);
  if (when !== "Tous les jours") parts.push(when);
  return parts.join(" · ");
}

const sameName = (a: string, b: string) =>
  a.trim().localeCompare(b.trim(), "fr", { sensitivity: "base" }) === 0;

/** Modèles dont aucune routine ne porte déjà le nom. */
export function templatesToDiscover<T extends { name: string }>(
  templates: T[],
  names: string[],
): T[] {
  return templates.filter((template) => !names.some((name) => sameName(name, template.name)));
}

/** Minuteur d'étape : `endsAt` quand il tourne, sinon le temps restant figé dans `left`. */
export type StepTimer = { endsAt: number | null; left: number };

export const startTimer = (minutes: number, now: number): StepTimer => ({
  endsAt: now + minutes * 60_000,
  left: minutes * 60_000,
});

/** Calculé depuis l'heure de fin : exact même après une mise en veille. */
export const remainingMs = ({ endsAt, left }: StepTimer, now: number): number =>
  endsAt === null ? left : Math.min(left, Math.max(0, endsAt - now));

export const pauseTimer = (timer: StepTimer, now: number): StepTimer => ({
  endsAt: null,
  left: remainingMs(timer, now),
});

export const resumeTimer = (timer: StepTimer, now: number): StepTimer => ({
  endsAt: now + timer.left,
  left: timer.left,
});

/** « 02:52 », « 1:05:00 » au-delà d'une heure. Arrondi à la seconde supérieure. */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const rest = `${two(Math.floor((total % 3600) / 60))}:${two(total % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
}

export const FAREWELLS: Record<Moment, string> = {
  matin: "Belle journée à toi.",
  soir: "Belle nuit à toi.",
  sport: "Bravo pour cette séance.",
  skincare: "Ta peau te remercie.",
  sunday_reset: "Une semaine toute neuve t'attend.",
  autre: "Prends soin de toi.",
};
