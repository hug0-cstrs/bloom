import { z } from "zod";
import { MOOD_IDS } from "./moods";

export const SetMoodSchema = z.object({
  /** Journée locale affichée à l'écran. */
  date: z.iso.date(),
  mood: z.enum(MOOD_IDS),
});

export const SetSleepSchema = z.object({
  date: z.iso.date(),
  /** `null` efface la nuit notée. */
  minutes: z.int().min(0).max(1440).nullable(),
});

export const SetEnergySchema = z.object({
  date: z.iso.date(),
  energy: z.int().min(1).max(5),
});
