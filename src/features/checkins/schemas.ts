import { z } from "zod";
import { MOOD_IDS } from "./moods";

export const SetMoodSchema = z.object({
  /** Journée locale affichée à l'écran. */
  date: z.iso.date(),
  mood: z.enum(MOOD_IDS),
});
