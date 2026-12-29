import { z } from "zod";

export const SOURCE_TYPES = ["routine", "habit", "task"] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

/** Pas proposés pour un rappel par intervalle, en minutes. */
export const INTERVALS = [30, 60, 90, 120, 180, 240] as const;

/** Heure locale `HH:mm`, sans secondes. */
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

/** Jours actifs (1 = lundi), triés et sans doublon. Vide : tous les jours. */
const days = z
  .array(z.int().min(1).max(7))
  .max(7)
  .transform((list) => [...new Set(list)].sort((a, b) => a - b));

export const ScheduleSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("once"), date: z.iso.date(), time }),
  z.object({ kind: z.literal("recurring"), time, days }),
  z
    .object({
      kind: z.literal("interval"),
      every: z.union(INTERVALS.map((minutes) => z.literal(minutes))),
      start: time,
      end: time,
      days,
    })
    .refine(({ start, end }) => start < end, { path: ["end"] }),
]);

const source = z.object({ type: z.enum(SOURCE_TYPES), id: z.uuid() });

export const SaveReminderSchema = z.object({
  /** Absent : nouveau rappel. */
  id: z.uuid().optional(),
  /** Seulement pour un rappel libre : un rappel lié prend le nom de son objet. */
  title: z.string().trim().max(30),
  /** Ignorée à la modification : un rappel ne change pas d'objet. */
  source: source.nullable(),
  schedule: ScheduleSchema,
});

export const ReminderIdSchema = z.object({ id: z.uuid() });
export const ToggleReminderSchema = z.object({ id: z.uuid(), enabled: z.boolean() });
export const ListRemindersSchema = source;

/** Lunes qui peuvent avoir un rappel. */
export const LUNAR_PHASES = ["new", "full"] as const;
export type LunarPhase = (typeof LUNAR_PHASES)[number];

/** Les rappels de lune se règlent ensemble : ceux qui sont allumés, et leur heure commune. */
export const MoonRemindersSchema = z.object({
  phases: z.array(z.enum(LUNAR_PHASES)).max(LUNAR_PHASES.length),
  time,
});
export type MoonReminders = z.output<typeof MoonRemindersSchema>;

/** Rappels proposés à l'onboarding : routine du matin et eau (D32). */
export const STARTER_KEYS = ["morning", "water"] as const;
export type StarterKey = (typeof STARTER_KEYS)[number];
export const StarterChoiceSchema = z.object({
  keys: z.array(z.enum(STARTER_KEYS)).max(STARTER_KEYS.length),
});
export const NoInputSchema = z.object({});

export type Schedule = z.output<typeof ScheduleSchema>;
export type ReminderSource = z.output<typeof source>;
export type SaveReminderInput = z.input<typeof SaveReminderSchema>;

/** Un rappel tel que l'écran le montre. */
export type Reminder = { id: string; title: string; enabled: boolean; schedule: Schedule };

/** Un rappel de départ tel que l'onboarding le propose. */
export type StarterReminder = { key: StarterKey; name: string; detail: string };
