"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { ActionError, authedAction } from "@/lib/actions";
import { findPage } from "./library";
import { FavoritePageSchema, SaveNoteSchema } from "./schemas";

const LIMIT = "Ton grimoire est plein. Retires-en une page pour continuer.";

function requirePage(page: string) {
  if (!findPage(page)) throw new ActionError("Cette fiche n'existe plus.");
}

/** Pose ou retire le marque-page. Le refaire ne change rien. */
export const setFavoritePage = authedAction(
  FavoritePageSchema,
  async ({ page, favorite }, { supabase, userId }): Promise<void> => {
    requirePage(page);
    const table = supabase.from("grimoire_favorites");
    const { error } = favorite
      ? await table.upsert(
          { user_id: userId, page },
          { onConflict: "user_id,page", ignoreDuplicates: true },
        )
      : await table.delete().eq("user_id", userId).eq("page", page);
    if (error?.code === "54000") throw new ActionError(LIMIT);
    if (error) throw error;
    refresh();
  },
);

/**
 * Tire la carte du jour. La base choisit la carte et la journée : l'action n'envoie rien. Refaite,
 * elle retrouve la même carte.
 */
export const drawCard = authedAction(z.object({}), async (_input, { supabase }): Promise<void> => {
  const { error } = await supabase.rpc("draw_tarot_card");
  if (error) throw error;
  refresh();
});

/** Une note par fiche ; vidée, elle disparaît. */
export const saveNote = authedAction(
  SaveNoteSchema,
  async ({ owner, page, content }, { supabase, userId }): Promise<void> => {
    if (owner !== userId) throw new ActionError("Cette note a été écrite avec un autre compte.");
    requirePage(page);
    const table = supabase.from("grimoire_notes");
    const { error } = content.trim()
      ? await table.upsert({ user_id: userId, page, content }, { onConflict: "user_id,page" })
      : await table.delete().eq("user_id", userId).eq("page", page);
    if (error?.code === "54000") throw new ActionError(LIMIT);
    if (error) throw error;
    refresh();
  },
);
