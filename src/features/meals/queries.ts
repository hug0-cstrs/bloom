import "server-only";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import type { LocalDate } from "@/lib/dates";
import { ingredientList, type Meal, type Recipe, type RecipeName } from "./logic";

/** Repas prévus ces jours-là. */
export async function getMeals(days: LocalDate[]): Promise<Meal[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("meal_plans")
    .select("plan_date, slot, title, recipe_id")
    .eq("user_id", userId)
    .in("plan_date", days);
  if (error) throw error;
  return data.map((row) => ({
    date: row.plan_date,
    slot: row.slot === "midi" ? "midi" : "soir",
    title: row.title,
    recipeId: row.recipe_id,
  }));
}

export type RecipeSummary = RecipeName & { ingredients: number };

/** Recettes du compte : les favorites d'abord, puis par ordre alphabétique. */
export async function getRecipes(): Promise<RecipeSummary[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("recipes")
    .select("id, title, is_favorite, ingredients")
    .eq("user_id", userId);
  if (error) throw error;
  return data
    .map((row) => ({
      id: row.id,
      title: row.title,
      favorite: row.is_favorite,
      ingredients: ingredientList(row.ingredients).length,
    }))
    .sort(
      (a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title, "fr"),
    );
}

/** Une recette entière. `null` si elle n'existe plus. */
export async function getRecipe(id: string): Promise<Recipe | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("recipes")
    .select("id, title, is_favorite, ingredients, preparation")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { is_favorite: favorite, ...recipe } = data;
  return { ...recipe, favorite };
}
