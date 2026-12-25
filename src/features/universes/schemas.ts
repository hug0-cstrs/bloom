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
});

export const UniverseIdSchema = z.object({ id: z.uuid() });

export type UniverseInput = z.input<typeof SaveUniverseSchema>;
