"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import { toEntryType } from "./entry-types";
import { findEntries } from "./queries";
import {
  EntryIdSchema,
  FavoriteEntrySchema,
  RestoreEntrySchema,
  SaveEntrySchema,
  SearchSchema,
  type DeletedEntry,
} from "./schemas";

const OTHER_ACCOUNT = "Cette page a été écrite avec un autre compte.";
const GONE = "Cette page n'existe plus.";
const LIMIT = "Ton journal a atteint 10 000 pages. Supprimes-en une pour continuer.";

/**
 * Crée la page à son premier enregistrement, puis la met à jour. Rejouer le même appel ne crée
 * pas de doublon : l'identifiant vient de l'écran. La journée d'une page ne change plus ensuite.
 */
export const saveEntry = authedAction(
  SaveEntrySchema,
  async ({ owner, id, date, type, title, content, answers }, { supabase, userId }) => {
    if (owner !== userId) throw new ActionError(OTHER_ACCOUNT);
    const values = { entry_type: type, title: title || null, content, answers };
    const update = async () => {
      const { data, error } = await supabase
        .from("journal_entries")
        .update(values)
        .eq("id", id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      return data !== null;
    };

    if (!(await update())) {
      const { error } = await supabase
        .from("journal_entries")
        .insert({ ...values, id, entry_date: date, user_id: userId });
      if (error?.code === "54000") throw new ActionError(LIMIT);
      // Créée entre-temps par un autre envoi de la même page.
      if (error?.code === "23505") {
        if (!(await update())) throw error;
      } else if (error) throw error;
    }
    refresh();
  },
);

export const setFavorite = authedAction(
  FavoriteEntrySchema,
  async ({ id, favorite }, { supabase, userId }) => {
    const { data, error } = await supabase
      .from("journal_entries")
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

/** Rend la page supprimée, pour que l'écran puisse proposer d'annuler. */
export const deleteEntry = authedAction(
  EntryIdSchema,
  async ({ id }, { supabase, userId }): Promise<DeletedEntry> => {
    const { data, error } = await supabase
      .from("journal_entries")
      .delete()
      .eq("id", id)
      .eq("user_id", userId)
      .select("id, entry_type, title, content, answers, entry_date, is_favorite, created_at")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ActionError(GONE);
    refresh();
    return {
      id: data.id,
      date: data.entry_date,
      type: toEntryType(data.entry_type),
      title: data.title ?? "",
      content: data.content,
      answers: data.answers,
      favorite: data.is_favorite,
      createdAt: data.created_at,
    };
  },
);

export const restoreEntry = authedAction(
  RestoreEntrySchema,
  async (entry, { supabase, userId }) => {
    const { error } = await supabase.from("journal_entries").insert({
      id: entry.id,
      entry_date: entry.date,
      entry_type: entry.type,
      title: entry.title || null,
      content: entry.content,
      answers: entry.answers,
      is_favorite: entry.favorite,
      created_at: entry.createdAt,
      user_id: userId,
    });
    if (error) throw error;
    refresh();
  },
);

/** Les mots cherchés sont intimes : une action les envoie en POST, hors des adresses et des logs. */
export const searchEntries = authedAction(SearchSchema, ({ query }) => findEntries(query));
