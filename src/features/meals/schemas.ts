import { z } from "zod";
import { FIRST_DAY, LAST_DAY, MAX_INGREDIENTS, MAX_PREPARATION, MAX_TITLE, SLOTS } from "./logic";

const id = z.uuid();
const title = z.string().trim().min(1).max(MAX_TITLE);

export const MealSlotSchema = z.object({
  date: z.iso.date().refine((date) => date >= FIRST_DAY && date <= LAST_DAY),
  slot: z.enum(SLOTS),
});
export const SaveMealSchema = MealSlotSchema.extend({ title, recipeId: id.nullable() });

export const RecipeIdSchema = z.object({ id });
export const SaveRecipeSchema = z.object({
  /** Choisi par l'écran : renvoyer la même recette ne la crée pas en double. */
  id,
  title,
  ingredients: z.string().trim().max(MAX_INGREDIENTS),
  preparation: z.string().trim().max(MAX_PREPARATION),
});
export const FavoriteRecipeSchema = z.object({ id, favorite: z.boolean() });
