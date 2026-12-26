import { z } from "zod";

export const MOMENTS = ["matin", "soir", "sport", "skincare", "sunday_reset", "autre"] as const;
export type Moment = (typeof MOMENTS)[number];

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((text) => text || null)
    .nullable();

/** Ce qu'une étape ouvre dans le lecteur (D48). Les autres étapes se cochent simplement. */
export const STEP_GUIDES = ["review", "chores", "meals", "planning", "intention"] as const;
export type StepGuide = (typeof STEP_GUIDES)[number];

export const StepSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: optionalText(500),
  durationMinutes: z.int().min(1).max(600).nullable(),
  opens: z.enum(STEP_GUIDES).nullable(),
});

export const SaveRoutineSchema = z.object({
  /** Absent : la routine est créée. */
  id: z.uuid().nullable(),
  name: z.string().trim().min(1).max(80),
  moment: z.enum(MOMENTS),
  scheduledTime: z.iso.time().nullable(),
  /** 1 = lundi … 7 = dimanche ; vide = tous les jours. */
  days: z
    .array(z.int().min(1).max(7))
    .max(7)
    .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
  steps: z.array(StepSchema).min(1).max(50),
});

export const DeleteRoutineSchema = z.object({ id: z.uuid() });

export type StepInput = z.input<typeof StepSchema>;
export type RoutineInput = z.input<typeof SaveRoutineSchema>;

/** Progression du jour : étapes passées, faites ou sautées. */
export const SetProgressSchema = z.object({
  routineId: z.uuid(),
  date: z.iso.date(),
  stepsDone: z.int().min(0).max(50),
});
