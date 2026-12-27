"use client";

import { usePending } from "@/features/offline/use-outbox";
import type { ShoppingItem } from "./schemas";

/** Les articles, coches en attente d'envoi comprises. */
export function useTicked(items: ShoppingItem[]): ShoppingItem[] {
  const pending = usePending("item");
  return items.map((item) => {
    const ticked = pending.find(({ input }) => input.id === item.id);
    if (!ticked) return item;
    return { ...item, checkedAt: ticked.input.checked ? new Date(ticked.at).toISOString() : null };
  });
}

/** Le compte au-dessus du titre : il suit les coches, même sans connexion. */
export function ItemsLeft({ items }: { items: ShoppingItem[] }) {
  const left = useTicked(items).filter(({ checkedAt }) => checkedAt === null).length;
  return left === 0 ? "Tout est pris" : `${left} article${left > 1 ? "s" : ""} à prendre`;
}
