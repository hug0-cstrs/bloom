import { addLocalDays, formatLongFr, toLocalDate, toLocalTime, type LocalDate } from "@/lib/dates";
import { formatTimeFr } from "@/lib/format-time";

/** « Aujourd'hui · 8 h 15 », « Hier », « Dimanche 12 avril », « Lundi 3 mars 2025 ». */
export function entryDateLabel(
  { date, createdAt }: { date: LocalDate; createdAt: string },
  today: LocalDate,
  timeZone: string,
): string {
  const day = date === today ? "Aujourd'hui" : date === addLocalDays(today, -1) ? "Hier" : null;
  if (day) {
    // Une page envoyée un autre jour que le sien n'a pas d'heure à montrer.
    return toLocalDate(createdAt, timeZone) === date
      ? `${day} · ${formatTimeFr(toLocalTime(createdAt, timeZone))}`
      : day;
  }
  const label = formatLongFr(date);
  const year = date.slice(0, 4) === today.slice(0, 4) ? "" : ` ${date.slice(0, 4)}`;
  return `${label.charAt(0).toUpperCase()}${label.slice(1)}${year}`;
}
