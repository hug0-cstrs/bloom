import { foldKeyword } from "@/features/journal/keywords";
import { addLocalDays, addLocalMonths, type LocalDate } from "@/lib/dates";

/** Mêmes limites que la base. */
export const MAX_TITLE = 80;
export const MAX_CHORES = 100;

export const EVERY = ["semaine", "quinzaine", "mois", "trimestre"] as const;
export type Every = (typeof EVERY)[number];

export const EVERY_LABELS: Record<Every, string> = {
  semaine: "Chaque semaine",
  quinzaine: "Toutes les 2 semaines",
  mois: "Chaque mois",
  trimestre: "Tous les 3 mois",
};

export type Chore = {
  id: string;
  title: string;
  every: Every;
  /** `null` : jamais faite. */
  lastDoneOn: LocalDate | null;
  createdAt: string;
};

/** Le jour où la tâche revient. `null` : jamais faite, c'est donc le moment. */
export function nextOn({ every, lastDoneOn }: Pick<Chore, "every" | "lastDoneOn">) {
  if (!lastDoneOn) return null;
  if (every === "semaine") return addLocalDays(lastDoneOn, 7);
  if (every === "quinzaine") return addLocalDays(lastDoneOn, 14);
  return addLocalMonths(lastDoneOn, every === "mois" ? 1 : 3);
}

export function isDue(chore: Pick<Chore, "every" | "lastDoneOn">, today: LocalDate): boolean {
  const next = nextOn(chore);
  return next === null || next <= today;
}

/** Proposées, jamais créées à sa place. */
const IDEAS: { title: string; every: Every }[] = [
  { title: "Passer l'aspirateur", every: "semaine" },
  { title: "Nettoyer la salle de bain", every: "semaine" },
  { title: "Arroser les plantes", every: "semaine" },
  { title: "Faire la poussière", every: "quinzaine" },
  { title: "Nettoyer le frigo", every: "mois" },
  { title: "Laver les vitres", every: "trimestre" },
  { title: "Trier un placard", every: "trimestre" },
];

/** Les idées qui ne sont pas déjà dans ses tâches. */
export function choreIdeas(chores: Pick<Chore, "title">[]) {
  const known = new Set(chores.map(({ title }) => foldKeyword(title)));
  return IDEAS.filter(({ title }) => !known.has(foldKeyword(title)));
}
