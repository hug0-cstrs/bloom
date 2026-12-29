import { TZDate } from "@date-fns/tz";
import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  format,
  getISODay,
  startOfISOWeek,
  startOfMonth,
} from "date-fns";
import { fr } from "date-fns/locale/fr";

/** Une journée dans le fuseau de l'utilisatrice, au format `YYYY-MM-DD`. */
export type LocalDate = string;
export type PartOfDay = "morning" | "afternoon" | "evening" | "night";

export const DEFAULT_TIMEZONE = "Europe/Paris";

const ISO_DATE = "yyyy-MM-dd";

function inTimeZone(instant: Date | string | number, timeZone: string): TZDate {
  const date = new TZDate(new Date(instant).getTime(), timeZone);
  if (Number.isNaN(date.getTime())) throw new RangeError("Invalid instant or time zone");
  return date;
}

/**
 * Les calculs sur une journée se font en UTC : ni le fuseau du serveur ni un
 * changement d'heure ne peuvent décaler le résultat.
 */
function parseLocalDate(date: LocalDate): TZDate {
  const parsed = new TZDate(`${date}T00:00:00Z`, "UTC");
  if (Number.isNaN(parsed.getTime()) || format(parsed, ISO_DATE) !== date) {
    throw new RangeError("Invalid local date, expected YYYY-MM-DD");
  }
  return parsed;
}

/** Journée à laquelle appartient un instant, dans le fuseau donné. */
export function toLocalDate(instant: Date | string | number, timeZone: string): LocalDate {
  return format(inTimeZone(instant, timeZone), ISO_DATE);
}

export function todayLocal(timeZone: string, now: Date = new Date()): LocalDate {
  return toLocalDate(now, timeZone);
}

export function addLocalDays(date: LocalDate, amount: number): LocalDate {
  return format(addDays(parseLocalDate(date), amount), ISO_DATE);
}

/** Instant où il est `hour` heures, ce jour-là, dans le fuseau donné. */
export function atLocalHour(date: LocalDate, hour: number, timeZone: string): Date {
  const day = parseLocalDate(date);
  const local = new TZDate(day.getFullYear(), day.getMonth(), day.getDate(), hour, timeZone);
  return new Date(local.getTime());
}

/** Instant où il est `time` (`HH:mm`), ce jour-là, dans le fuseau donné. */
export function atLocalTime(date: LocalDate, time: string, timeZone: string): Date {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(time);
  if (!match) throw new RangeError("Invalid local time, expected HH:mm");
  const [hours, minutes] = [Number(match[1]), Number(match[2])];
  if (hours > 23 || minutes > 59) throw new RangeError("Invalid local time, expected HH:mm");
  const day = parseLocalDate(date);
  const local = new TZDate(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    hours,
    minutes,
    timeZone,
  );
  return new Date(local.getTime());
}

/** Les 7 jours de la semaine de `date`, du lundi au dimanche. */
export function weekDays(date: LocalDate): LocalDate[] {
  const monday = startOfISOWeek(parseLocalDate(date));
  return Array.from({ length: 7 }, (_, index) => format(addDays(monday, index), ISO_DATE));
}

/** Nombre de jours de `from` à `to`, négatif si `to` est avant. */
export function localDaysBetween(from: LocalDate, to: LocalDate): number {
  return differenceInCalendarDays(parseLocalDate(to), parseLocalDate(from));
}

/** Premier jour du mois de `date`. */
export const monthOf = (date: LocalDate): LocalDate => `${date.slice(0, 7)}-01`;

/** Tous les jours du mois de `date`, du 1er au dernier. */
export function monthDays(date: LocalDate): LocalDate[] {
  const first = startOfMonth(parseLocalDate(date));
  const count = endOfMonth(first).getDate();
  return Array.from({ length: count }, (_, index) => format(addDays(first, index), ISO_DATE));
}

/** Même jour, `amount` mois plus tard, ramené au dernier jour du mois si besoin. */
export function addLocalMonths(date: LocalDate, amount: number): LocalDate {
  return format(addMonths(parseLocalDate(date), amount), ISO_DATE);
}

/** Vrai pour une date `YYYY-MM-DD` qui existe. */
export function isLocalDate(value: string): value is LocalDate {
  try {
    parseLocalDate(value);
    return true;
  } catch {
    return false;
  }
}

/** Jour de la semaine : 1 = lundi, 7 = dimanche. */
export function isoDow(date: LocalDate): number {
  return getISODay(parseLocalDate(date));
}

/** Jours actifs d'une habitude ou d'une routine. Aucun jour choisi = tous les jours. */
export function isActiveOn(daysOfWeek: number[], date: LocalDate): boolean {
  return daysOfWeek.length === 0 || daysOfWeek.includes(isoDow(date));
}

/** « mardi 14 avril », « vendredi 1er mai » */
export function formatLongFr(date: LocalDate): string {
  return format(parseLocalDate(date), "EEEE do MMMM", { locale: fr });
}

/** « 14 avril », « 1er mai » */
export function formatDayMonthFr(date: LocalDate): string {
  return format(parseLocalDate(date), "do MMMM", { locale: fr });
}

/** « 14 avr. » */
export function formatShortFr(date: LocalDate): string {
  return format(parseLocalDate(date), "d MMM", { locale: fr });
}

/** « lun. » */
export function formatWeekdayFr(date: LocalDate): string {
  return format(parseLocalDate(date), "EEE", { locale: fr });
}

/** « décembre 2026 » */
export function formatMonthFr(date: LocalDate): string {
  return format(parseLocalDate(date), "LLLL yyyy", { locale: fr });
}

/** « d'avril », « de mars 2025 » : l'année seulement si ce n'est pas celle de `today`. */
export function ofMonthFr(month: LocalDate, today: LocalDate): string {
  const label = formatMonthFr(month);
  const name = month.slice(0, 4) === today.slice(0, 4) ? label.split(" ")[0]! : label;
  return `${/^[ao]/.test(name) ? "d'" : "de "}${name}`;
}

/** Heure locale d'un instant, au format `HH:MM:SS` de la base. */
export function toLocalTime(instant: Date | string | number, timeZone: string): string {
  return format(inTimeZone(instant, timeZone), "HH:mm:ss");
}

/**
 * Heure locale, de 0 à 23. Par `Intl` : `TZDate` lit l'horloge en interne, ce que Next.js refuse
 * dans le layout racine (nuit automatique).
 */
export function localHour(instant: Date | string | number, timeZone: string): number {
  const format = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone });
  return Number(format.format(new Date(instant)));
}

/** Moment de la journée, selon les tranches de `docs/CONTENT.md` § 3. */
export function partOfDay(instant: Date | string | number, timeZone: string): PartOfDay {
  const hour = localHour(instant, timeZone);
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  if (hour >= 18 && hour < 23) return "evening";
  return "night";
}

/** Jours de la semaine, 1 = lundi. */
export const WEEKDAYS = [
  { day: 1, short: "L", name: "lundi" },
  { day: 2, short: "M", name: "mardi" },
  { day: 3, short: "M", name: "mercredi" },
  { day: 4, short: "J", name: "jeudi" },
  { day: 5, short: "V", name: "vendredi" },
  { day: 6, short: "S", name: "samedi" },
  { day: 7, short: "D", name: "dimanche" },
] as const;

/** Fuseaux IANA canoniques du moteur : ceux que propose la recherche. */
export function timeZoneNames(): string[] {
  return Intl.supportedValuesOf("timeZone");
}

const ZONE_NAME = /^[A-Z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+){0,2}$/;

/**
 * Nom IANA, alias compris (« America/Montreal ») : un appareil peut en renvoyer un.
 * Postgres revérifie avec sa propre liste (contrainte `profiles_timezone_valid`).
 */
export function isTimeZone(value: string): boolean {
  if (value.length > 64 || !ZONE_NAME.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
