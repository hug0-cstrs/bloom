import { z } from "zod";
import { EVERY, MAX_TITLE } from "./logic";

const id = z.uuid();
const day = z.iso.date().nullable();

export const SaveChoreSchema = z.object({
  /** Choisi par l'écran : renvoyer la même tâche ne la crée pas en double. */
  id,
  title: z.string().trim().min(1).max(MAX_TITLE),
  every: z.enum(EVERY),
  /** Seulement pour rendre une tâche supprimée telle qu'elle était. */
  lastDoneOn: day.optional(),
  createdAt: z.iso.datetime({ offset: true }).optional(),
});
export const DoneChoreSchema = z.object({ id, doneOn: day });
export const ChoreIdSchema = z.object({ id });
