import { z } from "zod";
import { MAX_VALUE } from "./logic";

export const IncrementHabitSchema = z.object({
  id: z.uuid(),
  /** Journée locale affichée à l'écran. */
  date: z.iso.date(),
  delta: z.int().min(-MAX_VALUE).max(MAX_VALUE),
});
