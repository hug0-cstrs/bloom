"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import {
  AddItemsSchema,
  CheckItemSchema,
  MAX_ITEMS,
  RemoveItemsSchema,
  SaveItemSchema,
} from "./schemas";

const GONE = "Cet article n'est plus dans ta liste.";
/** Une longue liste d'identifiants ne tiendrait pas dans une seule adresse. */
const CHUNK = 100;

/**
 * Ajoute des articles, ou rend ceux qui viennent d'être retirés. Renvoyer les mêmes après une
 * coupure ne les double pas.
 */
export const addItems = authedAction(
  AddItemsSchema,
  async ({ items }, { supabase, userId }): Promise<void> => {
    const now = new Date().toISOString();
    const { error } = await supabase.from("shopping_items").upsert(
      items.map(({ id, label, aisle, checkedAt, createdAt }) => ({
        id,
        user_id: userId,
        label,
        aisle,
        checked_at: checkedAt ?? null,
        created_at: createdAt ?? now,
      })),
      { onConflict: "id", ignoreDuplicates: true },
    );
    if (error?.code === "54000") {
      throw new ActionError(
        `Ta liste garde ${MAX_ITEMS} articles au plus. Retires-en avant d'en ajouter.`,
      );
    }
    if (error) throw error;
    refresh();
  },
);

export const saveItem = authedAction(
  SaveItemSchema,
  async ({ id, label, aisle }, { supabase, userId }): Promise<void> => {
    const { data, error } = await supabase
      .from("shopping_items")
      .update({ label, aisle })
      .eq("id", id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ActionError(GONE);
    refresh();
  },
);

export const checkItem = authedAction(
  CheckItemSchema,
  async ({ id, checked }, { supabase, userId }): Promise<void> => {
    const { data, error } = await supabase
      .from("shopping_items")
      .update({ checked_at: checked ? new Date().toISOString() : null })
      .eq("id", id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ActionError(GONE);
    refresh();
  },
);

export const removeItems = authedAction(
  RemoveItemsSchema,
  async ({ ids }, { supabase, userId }): Promise<void> => {
    for (let from = 0; from < ids.length; from += CHUNK) {
      const { error } = await supabase
        .from("shopping_items")
        .delete()
        .eq("user_id", userId)
        .in("id", ids.slice(from, from + CHUNK));
      if (error) throw error;
    }
    refresh();
  },
);
