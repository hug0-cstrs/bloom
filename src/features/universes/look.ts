import type { IllustrationName } from "@/components/bloom/illustration";
import { HABIT_COLORS, type HabitColor } from "@/features/habits/icons";

/** Aquarelles proposées pour un univers. Chacune existe aussi en version de nuit. */
export const PICTURES = [
  { name: "routine-skincare", label: "Sérums et pétales" },
  { name: "routine-sport", label: "Baskets" },
  { name: "inspiration-tasse", label: "Tasse fumante" },
  { name: "routine-soir", label: "Bougie et lune" },
  { name: "jardin-fleurs", label: "Fleurs et chaumière" },
  { name: "routine-matin", label: "Prairie au lever du jour" },
  { name: "routine-sunday-reset", label: "Fenêtre ouverte" },
  { name: "inspiration-coiffeuse", label: "Coiffeuse et parfums" },
  { name: "rappels-bougie-cloche", label: "Bougie et lavande" },
] as const satisfies { name: IllustrationName; label: string }[];
export type PictureName = (typeof PICTURES)[number]["name"];

/** L'accent d'un univers, en aplat : `bg-…` avec le texte qui s'y lit. */
export const ACCENTS: Record<HabitColor, string> = {
  sky: "bg-sky text-foreground",
  lavender: "bg-lavender text-foreground",
  orchid: "bg-orchid text-orchid-foreground",
  gold: "bg-gold text-gold-foreground",
};

/** Une valeur inconnue (aquarelle retirée de Bloom un jour) retombe sur un choix sûr. */
export const toPicture = (name: string): PictureName =>
  PICTURES.find((picture) => picture.name === name)?.name ?? "jardin-fleurs";
export const toAccent = (name: string): HabitColor =>
  HABIT_COLORS.find((color) => color.name === name)?.name ?? "lavender";

const plural = (count: number, word: string) => `${count}\u00a0${word}${count > 1 ? "s" : ""}`;

/** « 3 routines · 12 inspirations » ; ce qui manque ne s'affiche pas. */
export function universeDetail(routines: number, habits: number, inspirations: number): string {
  return (
    [
      routines && plural(routines, "routine"),
      habits && plural(habits, "habitude"),
      inspirations && plural(inspirations, "inspiration"),
    ]
      .filter(Boolean)
      .join(" · ") || "À composer"
  );
}
