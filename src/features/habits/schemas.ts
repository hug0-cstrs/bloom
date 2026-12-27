import { z } from "zod";
import { HABIT_COLORS, ICON_NAMES } from "./icons";
import { MAX_VALUE } from "./logic";

export const IncrementHabitSchema = z.object({
  id: z.uuid(),
  /** Journée locale affichée à l'écran. */
  date: z.iso.date(),
  delta: z.int().min(-MAX_VALUE).max(MAX_VALUE),
  /** Vrai quand ce geste atteint l'objectif : la réponse dit si la fleur du jour est éclose. */
  goal: z.boolean().default(false),
  /** Numéro du geste : renvoyé, il ne compte qu'une fois. */
  tap: z.uuid().optional(),
});

export const SaveHabitSchema = z.object({
  /** Absent : l'habitude est créée. */
  id: z.uuid().nullable(),
  name: z.string().trim().min(1).max(80),
  icon: z.enum(ICON_NAMES),
  color: z.enum(HABIT_COLORS.map((color) => color.name)),
  target: z.int().min(1).max(1000),
  unit: z
    .string()
    .trim()
    .max(20)
    .transform((text) => text || null)
    .nullable(),
  /** 1 = lundi … 7 = dimanche ; vide = tous les jours. */
  days: z
    .array(z.int().min(1).max(7))
    .max(7)
    .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
  /** Compte dans la carte Sport de Mon suivi. */
  sport: z.boolean(),
});

export const HabitIdSchema = z.object({ id: z.uuid() });

export type HabitInput = z.input<typeof SaveHabitSchema>;
