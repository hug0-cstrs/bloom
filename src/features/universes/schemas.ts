import { z } from "zod";
import { HABIT_COLORS } from "@/features/habits/icons";
import { PICTURES } from "./look";

export const MAX_NAME = 40;
export const MAX_TAGLINE = 80;

export const SaveUniverseSchema = z.object({
  /** Absent : l'univers est créé. */
  id: z.uuid().nullable(),
  name: z.string().trim().min(1).max(MAX_NAME),
  tagline: z
    .string()
    .trim()
    .max(MAX_TAGLINE)
    .transform((text) => text || null),
  accent: z.enum(HABIT_COLORS.map((color) => color.name)),
  illustration: z.enum(PICTURES.map((picture) => picture.name)),
  /** Faux : l'aquarelle reprend la place de l'image en couverture. */
  keepCover: z.boolean(),
});

export const UniverseIdSchema = z.object({ id: z.uuid() });

/** Tout ce que l'univers rassemble : ce qui n'y est pas en sort. */
export const UniverseItemsSchema = z.object({
  id: z.uuid(),
  routines: z.array(z.uuid()).max(500),
  habits: z.array(z.uuid()).max(500),
});

/** Ce que l'écran montre d'un univers. `cover` : image d'Inspiration, à la place de l'aquarelle. */
export type UniverseDraft = Omit<z.input<typeof SaveUniverseSchema>, "keepCover"> & {
  cover: string | null;
};
