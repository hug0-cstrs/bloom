"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import { attachInspiration, placeInspiration } from "./attach";
import {
  FavoriteSchema,
  InspirationIdSchema,
  PlaceSchema,
  RestoreSchema,
  SaveQuoteSchema,
} from "./schemas";

/** Supprime l'inspiration. Déjà supprimée : rien à faire. Ses fichiers partent plus tard (D41). */
export const deleteInspiration = authedAction(
  InspirationIdSchema,
  async ({ id }, { supabase, userId }) => {
    const { error } = await supabase
      .from("inspirations")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) throw error;
    refresh();
  },
);

const GONE = "Cet univers ou cette inspiration n'existe plus.";

/**
 * Remet l'inspiration, ses univers et ses couvertures. Un univers supprimé entre-temps est
 * ignoré, une couverture choisie entre-temps est gardée.
 */
export const restoreInspiration = authedAction(
  RestoreSchema,
  async ({ id, createdAt, favorite, universes, covers, ...item }, context) => {
    const { supabase, userId } = context;
    const content =
      item.kind === "image"
        ? { width: item.width, height: item.height }
        : { quote: item.quote, author: item.author };
    const problem = await attachInspiration(supabase, {
      ...content,
      id,
      is_favorite: favorite,
      created_at: createdAt,
      user_id: userId,
    });
    if (problem) throw new ActionError(problem);
    if (universes.length > 0) {
      const { data, error } = await supabase
        .from("universes")
        .select("id")
        .eq("user_id", userId)
        .in("id", universes);
      if (error) throw error;
      await placeInspiration(
        context,
        id,
        data.map((universe) => universe.id),
      );
    }
    if (item.kind === "image" && covers.length > 0) {
      const { error } = await supabase
        .from("universes")
        .update({ cover_id: id })
        .eq("user_id", userId)
        .in("id", covers)
        .is("cover_id", null);
      if (error) throw error;
    }
    refresh();
  },
);

export const setInspirationFavorite = authedAction(
  FavoriteSchema,
  async ({ id, favorite }, { supabase, userId }) => {
    const { error } = await supabase
      .from("inspirations")
      .update({ is_favorite: favorite })
      .eq("id", id)
      .eq("user_id", userId);
    if (error) throw error;
    refresh();
  },
);

/** Crée la citation ou la modifie. */
export const saveQuote = authedAction(
  SaveQuoteSchema,
  async ({ id, universe, ...text }, context) => {
    const { supabase, userId } = context;
    // Modifier d'abord : la limite de 500 ne concerne que les nouvelles.
    const { data, error } = await supabase
      .from("inspirations")
      .update(text)
      .eq("id", id)
      .eq("user_id", userId)
      .not("quote", "is", null)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      const problem = await attachInspiration(supabase, { ...text, id, user_id: userId });
      if (problem) throw new ActionError(problem);
      // Univers supprimé entre-temps : la citation est gardée, sans rangement.
      if (universe) await placeInspiration(context, id, [universe]);
    }
    refresh();
  },
);

/** Range l'inspiration dans ces univers, et seulement ceux-là. */
export const setInspirationUniverses = authedAction(
  PlaceSchema,
  async ({ id, universes }, context) => {
    const { supabase, userId } = context;
    // Ajouter avant de retirer : une coupure entre les deux ne fait rien perdre.
    if (!(await placeInspiration(context, id, universes))) throw new ActionError(GONE);
    const others = supabase
      .from("universe_items")
      .delete()
      .eq("inspiration_id", id)
      .eq("user_id", userId);
    const { error } = await (universes.length > 0
      ? others.not("universe_id", "in", `(${universes.join(",")})`)
      : others);
    if (error) throw error;
    refresh();
  },
);

/** Met l'image en couverture de ces univers, et seulement ceux-là. */
export const setInspirationCovers = authedAction(
  PlaceSchema,
  async ({ id, universes }, { supabase, userId }) => {
    const image = await supabase
      .from("inspirations")
      .select("id")
      .eq("id", id)
      .eq("user_id", userId)
      .is("quote", null)
      .maybeSingle();
    if (image.error) throw image.error;
    if (!image.data) throw new ActionError(GONE);

    if (universes.length > 0) {
      const { error } = await supabase
        .from("universes")
        .update({ cover_id: id })
        .eq("user_id", userId)
        .in("id", universes);
      if (error) throw error;
    }
    const others = supabase
      .from("universes")
      .update({ cover_id: null })
      .eq("user_id", userId)
      .eq("cover_id", id);
    const { error } = await (universes.length > 0
      ? others.not("id", "in", `(${universes.join(",")})`)
      : others);
    if (error) throw error;
    refresh();
  },
);
