import { z } from "zod";
import { isLocalDate, isTimeZone, todayLocal } from "@/lib/dates";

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

export const FIRST_BIRTH_DATE = "1900-01-01";

/** Pas encore commencée même là où le jour se lève en premier : c'est une faute de frappe. */
const isPast = (date: string) => date <= todayLocal("Pacific/Kiritimati");

/** `null` efface la date. */
export const BirthDateSchema = z.object({
  birthDate: z
    .string()
    .refine(
      (date) => isLocalDate(date) && date >= FIRST_BIRTH_DATE && isPast(date),
      "Choisis une date entre 1900 et aujourd'hui.",
    )
    .nullable(),
});

/** Les trois chiffres de « Mon voyage ». */
export type ProfileStats = { activeDays: number; streak: number; flowers: number };
