import type { LocalDate } from "@/lib/dates";
import { recipeName } from "./logic";
import { MealWeek } from "./meal-week";
import { getMeals, getRecipes } from "./queries";

/** Étape « Préparer les repas » d'une routine : la semaine à remplir. */
export async function MealsStep({ days, today }: { days: LocalDate[]; today: LocalDate }) {
  const [meals, recipes] = await Promise.all([getMeals(days), getRecipes()]);
  return (
    <MealWeek plain days={days} meals={meals} recipes={recipes.map(recipeName)} today={today} />
  );
}
