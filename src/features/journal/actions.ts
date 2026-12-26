"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import { toEntryType } from "./entry-types";
import { requireOpenJournal } from "./lock";
import { attachPhoto } from "./attach-photo";
import { findByKeyword, findEntries } from "./queries";
import {
  EntryIdSchema,
  FavoriteEntrySchema,
  KeywordSchema,
  PhotoIdSchema,
  RestoreEntrySchema,
  RestorePhotoSchema,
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
  async ({ owner, id, date, type, title, content, answers, keywords }, { supabase, userId }) => {
    if (owner !== userId) throw new ActionError(OTHER_ACCOUNT);
    const values = { entry_type: type, title: title || null, content, answers, keywords };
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
    await requireOpenJournal();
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
    await requireOpenJournal();
    // Lues avant : elles s'effacent avec la page. Leurs fichiers restent encore un jour (D41).
    const photos = await supabase
      .from("journal_photos")
      .select("id, width, height, created_at")
      .eq("entry_id", id)
      .eq("user_id", userId);
    if (photos.error) throw photos.error;
    const { data, error } = await supabase
      .from("journal_entries")
      .delete()
      .eq("id", id)
      .eq("user_id", userId)
      .select(
        "id, entry_type, title, content, answers, keywords, entry_date, is_favorite, created_at",
      )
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
      keywords: data.keywords,
      favorite: data.is_favorite,
      createdAt: data.created_at,
      photos: photos.data.map(({ created_at, ...photo }) => ({ ...photo, createdAt: created_at })),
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
      keywords: entry.keywords,
      is_favorite: entry.favorite,
      created_at: entry.createdAt,
      user_id: userId,
    });
    // Déjà revenue : un premier essai s'est arrêté avant ses photos.
    if (error && error.code !== "23505") throw error;
    for (const { createdAt, ...photo } of entry.photos) {
      const problem = await attachPhoto(supabase, {
        ...photo,
        entry_id: entry.id,
        created_at: createdAt,
        user_id: userId,
      });
      if (problem) throw new ActionError(problem);
    }
    refresh();
  },
);

/** Retire la photo de sa page. Déjà retirée : rien à faire. */
export const deletePhoto = authedAction(PhotoIdSchema, async ({ id }, { supabase, userId }) => {
  await requireOpenJournal();
  const { error } = await supabase
    .from("journal_photos")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
  refresh();
});

export const restorePhoto = authedAction(
  RestorePhotoSchema,
  async ({ entry, createdAt, ...photo }, { supabase, userId }) => {
    const problem = await attachPhoto(supabase, {
      ...photo,
      entry_id: entry,
      created_at: createdAt,
      user_id: userId,
    });
    if (problem) throw new ActionError(problem);
    refresh();
  },
);

/** Les mots cherchés et les mots-clés sont intimes : une action les envoie en POST, hors des adresses et des logs. */
export const searchEntries = authedAction(SearchSchema, ({ query }) => findEntries(query));

export const keywordEntries = authedAction(KeywordSchema, ({ keyword }) => findByKeyword(keyword));
