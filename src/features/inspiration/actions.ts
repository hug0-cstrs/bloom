"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction, type ActionContext } from "@/lib/actions";
import { attachInspiration } from "./attach";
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

/** Remet l'inspiration et ses univers. Un univers supprimé entre-temps est ignoré. */
export const restoreInspiration = authedAction(
  RestoreSchema,
  async ({ id, createdAt, favorite, universes, ...item }, context) => {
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
      await place(
        context,
        id,
        data.map((universe) => universe.id),
      );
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
  async ({ id, ...text }, { supabase, userId }) => {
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
    await place(context, id, universes);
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

async function place({ supabase, userId }: ActionContext, id: string, universes: string[]) {
  if (universes.length === 0) return;
  const { error } = await supabase.from("universe_items").upsert(
    universes.map((universe_id) => ({ universe_id, inspiration_id: id, user_id: userId })),
    { onConflict: "universe_id,inspiration_id", ignoreDuplicates: true },
  );
  if (error?.code === "23503") {
    throw new ActionError("Cet univers ou cette inspiration n'existe plus.");
  }
  if (error) throw error;
}
