"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import {
  FavoriteRecipeSchema,
  MealSlotSchema,
  RecipeIdSchema,
  SaveMealSchema,
  SaveRecipeSchema,
} from "./schemas";

const GONE = "Cette recette n'existe plus.";

/** Prévoit un repas, ou remplace celui du même créneau. Sert aussi à annuler un retrait. */
export const saveMeal = authedAction(
  SaveMealSchema,
  async ({ date, slot, title, recipeId }, { supabase, userId }): Promise<void> => {
    const { error } = await supabase
      .from("meal_plans")
      .upsert(
        { user_id: userId, plan_date: date, slot, title, recipe_id: recipeId },
        { onConflict: "user_id,plan_date,slot" },
      );
    if (error?.code === "23503") throw new ActionError(GONE);
    if (error?.code === "54000") {
      throw new ActionError("Tu as déjà 5 000 repas. Retires-en d'anciens pour continuer.");
    }
    if (error) throw error;
    refresh();
  },
);

export const deleteMeal = authedAction(
  MealSlotSchema,
  async ({ date, slot }, { supabase, userId }): Promise<void> => {
    const { error } = await supabase
      .from("meal_plans")
      .delete()
      .eq("user_id", userId)
      .eq("plan_date", date)
      .eq("slot", slot);
    if (error) throw error;
    refresh();
  },
);

/** Crée la recette ou la remplace. La base renomme les repas qui l'utilisent. */
export const saveRecipe = authedAction(
  SaveRecipeSchema,
  async (recipe, { supabase, userId }): Promise<void> => {
    const { error } = await supabase.from("recipes").upsert({ ...recipe, user_id: userId });
    if (error?.code === "54000") {
      throw new ActionError("Tu as déjà 500 recettes. Supprimes-en une pour en ajouter une autre.");
    }
    if (error) throw error;
    refresh();
  },
);

export const setFavoriteRecipe = authedAction(
  FavoriteRecipeSchema,
  async ({ id, favorite }, { supabase, userId }): Promise<void> => {
    const { data, error } = await supabase
      .from("recipes")
      .update({ is_favorite: favorite })
      .eq("id", id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ActionError(GONE);
    refresh();
  },
);

/**
 * Supprime la recette. Les repas prévus gardent leur nom. Pas de `refresh()` : l'écran ouvert est
 * celui de la recette, il s'afficherait « introuvable » avant de se fermer.
 */
export const deleteRecipe = authedAction(
  RecipeIdSchema,
  async ({ id }, { supabase, userId }): Promise<void> => {
    const { error } = await supabase.from("recipes").delete().eq("id", id).eq("user_id", userId);
    if (error) throw error;
  },
);
