import { foldKeyword } from "@/features/journal/keywords";
import { addLocalDays, formatDayMonthFr, isLocalDate, weekDays, type LocalDate } from "@/lib/dates";

export const SLOTS = ["midi", "soir"] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_LABELS: Record<Slot, string> = { midi: "Midi", soir: "Soir" };

/** Mêmes limites que la base. */
export const MAX_TITLE = 120;
export const MAX_INGREDIENTS = 4000;
export const MAX_PREPARATION = 10_000;

/** Bornes du calendrier : une année mal tapée ne mène nulle part. */
export const FIRST_DAY = "2000-01-01";
export const LAST_DAY = "2099-12-31";

export type Meal = {
  date: LocalDate;
  slot: Slot;
  /** Le plat, ou le nom de la recette. */
  title: string;
  recipeId: string | null;
};
export type RecipeName = { id: string; title: string; favorite: boolean };
export type RecipeSummary = RecipeName & { ingredients: string[] };
export type Recipe = RecipeName & { ingredients: string; preparation: string };

/** Semaine demandée par l'adresse, du lundi au dimanche ; sinon celle d'aujourd'hui. */
export function readWeek(value: string | string[] | undefined, today: LocalDate): LocalDate[] {
  const valid =
    typeof value === "string" && isLocalDate(value) && value >= FIRST_DAY && value <= LAST_DAY;
  return weekDays(valid ? value : today);
}

export function weekHref(monday: LocalDate, today: LocalDate): string {
  return monday === weekDays(today)[0] ? "/maison" : `/maison?semaine=${monday}`;
}

/** « Cette semaine », « Semaine prochaine », « Semaine dernière », sinon ses dates. */
export function weekLabel(days: LocalDate[], today: LocalDate): string {
  const [monday = today] = days;
  const current = weekDays(today)[0]!;
  if (monday === current) return "Cette semaine";
  if (monday === addLocalDays(current, 7)) return "Semaine prochaine";
  if (monday === addLocalDays(current, -7)) return "Semaine dernière";
  return weekSpan(days);
}

/** « Du 21 au 27 décembre », « Du 28 décembre au 3 janvier » */
export function weekSpan(days: LocalDate[]): string {
  const [first, last] = [days[0]!, days.at(-1)!];
  const start = formatDayMonthFr(first);
  const sameMonth = first.slice(0, 7) === last.slice(0, 7);
  return `Du ${sameMonth ? start.split(" ")[0] : start} au ${formatDayMonthFr(last)}`;
}

/** Les ingrédients d'une recette : un par ligne, sans les lignes vides. */
export function ingredientList(ingredients: string): string[] {
  return ingredients
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Seulement le nom : le reste n'a pas à partir vers l'écran. */
export const recipeName = ({ id, title, favorite }: RecipeName): RecipeName => ({
  id,
  title,
  favorite,
});

/**
 * Recettes des repas à venir, chacune une fois, dans l'ordre des jours. Sans ingrédient noté, il
 * n'y a rien à acheter.
 */
export function recipesToBuy(meals: Meal[], recipes: RecipeSummary[], today: LocalDate) {
  const ahead = meals
    .filter(({ date }) => date >= today)
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.slot.localeCompare(b.slot));
  return [...new Set(ahead.map(({ recipeId }) => recipeId))].flatMap((id) => {
    const recipe = recipes.find((item) => item.id === id);
    if (!recipe?.ingredients.length) return [];
    const times = ahead.filter(({ recipeId }) => recipeId === id).length;
    return [{ id: recipe.id, title: recipe.title, times, ingredients: recipe.ingredients }];
  });
}

/** Recettes dont le nom contient ce qui est tapé, dans leur ordre. Rien de tapé : les premières. */
export function matchRecipes(recipes: RecipeName[], typed: string, limit = 8): RecipeName[] {
  const query = foldKeyword(typed.trim());
  return recipes.filter(({ title }) => foldKeyword(title).includes(query)).slice(0, limit);
}
