import { z } from "zod";
import { isTimeZone } from "@/lib/dates";

export const DisplayNameSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Comment veux-tu qu'on t'appelle ?")
    .max(50, "50 caractères au maximum."),
});

export const TimeZoneSchema = z.object({
  timeZone: z.string().max(64).refine(isTimeZone, "Ce fuseau horaire n'existe pas."),
});

/** Les trois chiffres de « Mon voyage ». */
export type ProfileStats = { activeDays: number; streak: number; flowers: number };
