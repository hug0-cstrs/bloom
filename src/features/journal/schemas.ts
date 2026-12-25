import { z } from "zod";
import { ENTRY_TYPE_IDS, GRATITUDE_HINTS } from "./entry-types";
import { MAX_KEYWORD, MAX_KEYWORDS } from "./keywords";
import { MAX_ANSWER, MAX_CONTENT, MAX_QUERY, MAX_TITLE } from "./logic";
import { MAX_PHOTOS } from "./photos";

const id = z.uuid();

/** Le texte est gardé tel quel. Postgres refuse le caractère nul, jamais tapé au clavier. */
const text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) => value.replaceAll("\0", ""));

const keyword = text(MAX_KEYWORD).refine((value) => value.trim() !== "");

const fields = z.object({
  id,
  date: z.iso.date(),
  type: z.enum(ENTRY_TYPE_IDS),
  title: text(MAX_TITLE),
  content: text(MAX_CONTENT),
  answers: z.array(text(MAX_ANSWER)).max(GRATITUDE_HINTS.length),
  keywords: z.array(keyword).max(MAX_KEYWORDS),
});

const answersOnlyForGratitude = (entry: { type: string; answers: string[] }) =>
  entry.type === "gratitude" || entry.answers.length === 0;

/** `owner` : le compte qui a écrit. Un brouillon ne part jamais dans un autre compte. */
export const SaveEntrySchema = fields.extend({ owner: z.uuid() }).refine(answersOnlyForGratitude);
export const SearchSchema = z.object({ query: text(MAX_QUERY) });
export const KeywordSchema = z.object({ keyword });
export const EntryIdSchema = z.object({ id });
export const FavoriteEntrySchema = z.object({ id, favorite: z.boolean() });

const createdAt = z.iso.datetime({ offset: true });
const side = z.int().min(1).max(4096);
const PhotoSchema = z.object({ id, width: side, height: side, createdAt });

export const PhotoIdSchema = z.object({ id });
/** Photo retirée, à remettre sur sa page. */
export const RestorePhotoSchema = PhotoSchema.extend({ entry: id });

/** Page supprimée, gardée par l'écran le temps de pouvoir annuler. */
export const RestoreEntrySchema = fields
  .extend({
    favorite: z.boolean(),
    createdAt,
    photos: z.array(PhotoSchema).max(MAX_PHOTOS),
  })
  .refine(answersOnlyForGratitude);

export type DeletedEntry = z.output<typeof RestoreEntrySchema>;
