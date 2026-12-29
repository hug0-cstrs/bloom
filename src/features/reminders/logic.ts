import { atLocalTime, formatDayMonthFr, toLocalDate, toLocalTime, WEEKDAYS } from "@/lib/dates";
import type { Tables, TablesInsert } from "@/lib/supabase/database.types";
import type { LunarPhase, Reminder, Schedule, SourceType } from "./schemas";

export const MAX_REMINDERS_PER_SOURCE = 10;

/** « 08:30 » → « 8 h 30 », « 08:00 » → « 8 h ». */
export function formatClock(time: string): string {
  const [hours = "0", minutes = "00"] = time.split(":");
  return minutes === "00" ? `${Number(hours)} h` : `${Number(hours)} h ${minutes}`;
}

/** 120 → « 2 h », 90 → « 1 h 30 », 30 → « 30 min ». */
export function formatEvery(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest}`;
}

/** Jours d'un rappel, à lire d'un coup d'œil. */
export function formatDays(days: number[]): string {
  const key = days.join(",");
  if (days.length === 0 || key === "1,2,3,4,5,6,7") return "Chaque jour";
  if (key === "1,2,3,4,5") return "En semaine";
  if (key === "6,7") return "Le week-end";
  if (days.length === 1) return `Le ${WEEKDAYS[days[0]! - 1]!.name}`;
  const names = days.map((day) => WEEKDAYS[day - 1]!.name.slice(0, 3) + ".");
  return names.join(" ").replace(/^./, (first) => first.toUpperCase());
}

export function describeSchedule(schedule: Schedule): string {
  switch (schedule.kind) {
    case "once":
      return `Le ${formatDayMonthFr(schedule.date)} à ${formatClock(schedule.time)}`;
    case "recurring":
      return `${formatDays(schedule.days)} à ${formatClock(schedule.time)}`;
    case "interval":
      return `${formatDays(schedule.days)}, toutes les ${formatEvery(schedule.every)} de ${formatClock(schedule.start)} à ${formatClock(schedule.end)}`;
  }
}

type ScheduleColumns = Pick<
  TablesInsert<"reminders">,
  | "kind"
  | "fire_at"
  | "time_of_day"
  | "days_of_week"
  | "interval_minutes"
  | "window_start"
  | "window_end"
>;

/** Colonnes de la base pour une planification : les champs des autres types sont vidés. */
export function scheduleColumns(schedule: Schedule, timeZone: string): ScheduleColumns {
  const empty = {
    fire_at: null,
    time_of_day: null,
    days_of_week: [],
    interval_minutes: null,
    window_start: null,
    window_end: null,
  };
  switch (schedule.kind) {
    case "once":
      return {
        ...empty,
        kind: "once",
        fire_at: atLocalTime(schedule.date, schedule.time, timeZone).toISOString(),
      };
    case "recurring":
      return {
        ...empty,
        kind: "recurring",
        time_of_day: schedule.time,
        days_of_week: schedule.days,
      };
    case "interval":
      return {
        ...empty,
        kind: "interval",
        interval_minutes: schedule.every,
        window_start: schedule.start,
        window_end: schedule.end,
        days_of_week: schedule.days,
      };
  }
}

type ReminderRow = Pick<
  Tables<"reminders">,
  | "kind"
  | "fire_at"
  | "time_of_day"
  | "days_of_week"
  | "interval_minutes"
  | "window_start"
  | "window_end"
>;

const clock = (time: string | null) => (time ?? "00:00").slice(0, 5);

/** Planification d'une ligne de la base, dans le fuseau de l'utilisatrice. */
export function scheduleOf(row: ReminderRow, timeZone: string): Schedule {
  if (row.kind === "once" && row.fire_at) {
    return {
      kind: "once",
      date: toLocalDate(row.fire_at, timeZone),
      time: clock(toLocalTime(row.fire_at, timeZone)),
    };
  }
  if (row.kind === "interval") {
    return {
      kind: "interval",
      every: row.interval_minutes as Extract<Schedule, { kind: "interval" }>["every"],
      start: clock(row.window_start),
      end: clock(row.window_end),
      days: row.days_of_week,
    };
  }
  return { kind: "recurring", time: clock(row.time_of_day), days: row.days_of_week };
}

/** Colonnes à lire pour montrer un rappel et ouvrir sa feuille. */
export const REMINDER_COLUMNS =
  "id, title, enabled, kind, fire_at, time_of_day, days_of_week, interval_minutes, window_start, window_end";

export function toReminder(
  row: ReminderRow & Pick<Tables<"reminders">, "id" | "title" | "enabled">,
  timeZone: string,
): Reminder {
  return {
    id: row.id,
    title: row.title,
    enabled: row.enabled,
    schedule: scheduleOf(row, timeZone),
  };
}

/**
 * Écran ouvert par la notification : toujours un chemin interne. Il est calculé à l'envoi,
 * pour que les rappels déjà créés suivent aussi.
 */
export function reminderUrl({
  id,
  kind,
  source_type: type,
  source_id: sourceId,
}: Pick<Tables<"reminders">, "id" | "kind" | "source_type" | "source_id">): string {
  if (kind === "lunar") return "/grimoire/lune";
  if (!sourceId) return `/planning?rappel=${id}`;
  if (type === "routine") return `/routines/${sourceId}/lecture`;
  if (type === "task") return `/planning?tache=${sourceId}`;
  if (type === "habit") return "/suivi";
  return "/";
}

/** Corps doux de la notification, sans donnée intime (voir docs/CONTENT.md § 4). */
export const SOURCE_BODIES: Record<SourceType | "free", string> = {
  routine: "Ta routine t'attend.",
  habit: "Un petit pas pour aujourd'hui.",
  task: "C'est le moment d'y penser.",
  free: "Un petit mot de toi, pour toi.",
};

/** Heure des rappels de lune tant qu'aucune n'a été choisie. */
export const MOON_TIME = "20:00";

export const MOON_MESSAGES: Record<LunarPhase, { title: string; body: string }> = {
  new: { title: "Nouvelle lune ce soir 🌑", body: "Un beau moment pour semer une envie." },
  full: { title: "Pleine lune ce soir 🌕", body: "Un beau moment pour lâcher prise." },
};

/** Titre de notification : 30 caractères au plus. */
export function notificationTitle(name: string): string {
  const clean = name.trim();
  return clean.length <= 30 ? clean : `${clean.slice(0, 29).trimEnd()}…`;
}

/** Un rappel ponctuel doit tomber dans le futur. */
export function isPast(schedule: Schedule, timeZone: string, now = new Date()): boolean {
  return (
    schedule.kind === "once" &&
    atLocalTime(schedule.date, schedule.time, timeZone).getTime() <= now.getTime()
  );
}
