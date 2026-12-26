import { z } from "zod";
import { MAX_AUTHOR, MAX_QUOTE } from "./images";

const id = z.uuid();
const side = z.int().min(1).max(4096);

/** Bloom pose les guillemets : ceux qui entourent déjà le texte sont retirés. */
const quote = z
  .string()
  // Bornée avant toute recherche, avec de la place pour des guillemets et des espaces autour.
  .max(MAX_QUOTE + 20)
  .transform((text) => {
    const trimmed = text.trim();
    return (/^[«“"]([^«»“”"]+)[»”"]$/.exec(trimmed)?.[1] ?? trimmed).trim();
  })
  .pipe(z.string().min(1).max(MAX_QUOTE));
const author = z
  .string()
  .trim()
  .max(MAX_AUTHOR)
  .transform((text) => text || null);
/** 20 univers au plus par compte. */
const universes = z.array(id).max(20);

export const InspirationIdSchema = z.object({ id });
export const FavoriteSchema = z.object({ id, favorite: z.boolean() });
export const PlaceSchema = z.object({ id, universes });

/** `id` choisi par l'écran : renvoyer la même citation ne la crée pas en double. */
export const SaveQuoteSchema = z.object({
  id,
  quote,
  author,
  /** Univers où ranger une nouvelle citation. */
  universe: id.nullable(),
});

const kept = {
  id,
  createdAt: z.iso.datetime({ offset: true }),
  favorite: z.boolean(),
  universes,
  covers: universes,
};
/** Inspiration supprimée, gardée par l'écran le temps de pouvoir annuler. */
export const RestoreSchema = z.discriminatedUnion("kind", [
  z.object({ ...kept, kind: z.literal("image"), width: side, height: side }),
  z.object({ ...kept, kind: z.literal("quote"), quote, author }),
]);
