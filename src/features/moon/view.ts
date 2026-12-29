import "server-only";
import {
  addLocalMonths,
  isLocalDate,
  localDaysBetween,
  monthDays,
  monthOf,
  type LocalDate,
} from "@/lib/dates";
import { moonOn, nextMoon, type MoonDay } from "@/lib/moon";

const FIRST_DAY = "2000-01-01";
const LAST_DAY = "2099-12-31";
const LUNE = "/grimoire/lune";

export type DatedMoon = MoonDay & { date: LocalDate };
export type ComingMoon = { phase: "new" | "full"; name: string; date: LocalDate; when: string };

const isShown = (date: string) => isLocalDate(date) && date >= FIRST_DAY && date <= LAST_DAY;

/** Adresse modifiable à la main : une date inconnue ou trop lointaine vaut le mois en cours. */
export function readMoonParams(
  params: Record<string, string | string[] | undefined>,
  today: LocalDate,
): { month: LocalDate; day: LocalDate | null } {
  const day = typeof params.jour === "string" && isShown(params.jour) ? params.jour : null;
  const month = `${String(params.mois)}-01`;
  return { day, month: day ? monthOf(day) : isShown(month) ? month : monthOf(today) };
}

/** Adresse d'un mois du calendrier, ou rien au-delà de ce qu'il montre. */
export function monthHref(month: LocalDate, today: LocalDate): string | undefined {
  if (!isShown(month)) return undefined;
  return month === monthOf(today) ? LUNE : `${LUNE}?mois=${month.slice(0, 7)}`;
}

export const dayHref = (date: LocalDate) => `${LUNE}?jour=${date}`;

export function moonMonth(month: LocalDate, today: LocalDate, timeZone: string) {
  return {
    days: monthDays(month).map((date): DatedMoon => ({ date, ...moonOn(date, timeZone) })),
    previous: monthHref(addLocalMonths(month, -1), today),
    next: monthHref(addLocalMonths(month, 1), today),
  };
}

/** Prochaines nouvelle et pleine lune, la plus proche d'abord. Celle du jour compte. */
export function comingMoons(today: LocalDate, timeZone: string): [ComingMoon, ComingMoon] {
  const coming = (phase: ComingMoon["phase"], name: string): ComingMoon => {
    const date = nextMoon(phase, today, timeZone);
    return { phase, name, date, when: inDays(localDaysBetween(today, date)) };
  };
  const newMoon = coming("new", "Nouvelle lune");
  const fullMoon = coming("full", "Pleine lune");
  return newMoon.date < fullMoon.date ? [newMoon, fullMoon] : [fullMoon, newMoon];
}

function inDays(days: number): string {
  if (days === 0) return "aujourd'hui";
  return days === 1 ? "demain" : `dans ${days} jours`;
}

/** Fiche du grimoire qui accompagne chaque lune. */
export const RITUALS = { new: "nouvelle-lune", full: "pleine-lune" } as const;
