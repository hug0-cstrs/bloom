import { z } from "zod";
import { AISLES } from "./aisles";

/** Mêmes limites que la base. */
export const MAX_LABEL = 120;
export const MAX_ITEMS = 300;

const id = z.uuid();
const instant = z.iso.datetime({ offset: true });
const fields = {
  id,
  label: z.string().trim().min(1).max(MAX_LABEL),
  aisle: z.enum(AISLES),
};

/** `checkedAt` et `createdAt` ne servent qu'à rendre un article retiré. */
export const AddItemsSchema = z.object({
  items: z
    .array(
      z.object({
        ...fields,
        checkedAt: instant.nullable().optional(),
        createdAt: instant.optional(),
      }),
    )
    .min(1)
    .max(MAX_ITEMS),
});
export const SaveItemSchema = z.object(fields);
export const CheckItemSchema = z.object({ id, checked: z.boolean() });
export const RemoveItemsSchema = z.object({ ids: z.array(id).min(1).max(MAX_ITEMS) });

export type NewItem = z.input<typeof SaveItemSchema>;
export type ShoppingItem = NewItem & { checkedAt: string | null; createdAt: string };
