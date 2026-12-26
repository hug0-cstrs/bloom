import { z } from "zod";
import {
  FIRST_DAY,
  KINDS,
  MAX_EXERCISE_NAME,
  MAX_EXERCISES,
  MAX_MINUTES,
  MAX_NOTE,
  MAX_REPS,
  MAX_SETS,
  MAX_WEIGHT,
} from "./logic";

const id = z.uuid().toLowerCase();

export const WorkoutIdSchema = z.object({ id });

export const SaveWorkoutSchema = z.object({
  /** Choisi par l'écran : renvoyer la même séance ne la crée pas en double. */
  id,
  date: z.iso.date().refine((date) => date >= FIRST_DAY),
  kind: z.enum(KINDS),
  minutes: z.int().min(1).max(MAX_MINUTES).nullable(),
  feeling: z.int().min(1).max(5).nullable(),
  note: z.string().trim().max(MAX_NOTE),
  exercises: z
    .array(
      z.object({
        exercise: z.string().trim().min(1).max(MAX_EXERCISE_NAME),
        sets: z.int().min(1).max(MAX_SETS),
        reps: z.int().min(1).max(MAX_REPS).nullable(),
        weight: z.number().min(0.01).max(MAX_WEIGHT).nullable(),
      }),
    )
    .max(MAX_EXERCISES),
});
