"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import { attachImage } from "./attach-image";
import { InspirationIdSchema, RestoreImageSchema } from "./schemas";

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

export const restoreImage = authedAction(
  RestoreImageSchema,
  async ({ createdAt, ...image }, { supabase, userId }) => {
    const problem = await attachImage(supabase, {
      ...image,
      created_at: createdAt,
      user_id: userId,
    });
    if (problem) throw new ActionError(problem);
    refresh();
  },
);
