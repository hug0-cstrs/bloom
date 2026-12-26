import { z } from "zod";

const id = z.uuid();
const side = z.int().min(1).max(4096);

export const InspirationIdSchema = z.object({ id });

/** Image supprimée, gardée par l'écran le temps de pouvoir annuler. */
export const RestoreImageSchema = z.object({
  id,
  width: side,
  height: side,
  createdAt: z.iso.datetime({ offset: true }),
});
