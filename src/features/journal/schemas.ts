import { z } from "zod";
import { ENTRY_TYPE_IDS, GRATITUDE_HINTS } from "./entry-types";
import { MAX_ANSWER, MAX_CONTENT, MAX_QUERY, MAX_TITLE } from "./logic";

const id = z.uuid();

/** Le texte est gardé tel quel. Postgres refuse le caractère nul, jamais tapé au clavier. */
const text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) => value.replaceAll("\0", ""));

const fields = z.object({
  id,
  date: z.iso.date(),
  type: z.enum(ENTRY_TYPE_IDS),
  title: text(MAX_TITLE),
  content: text(MAX_CONTENT),
  answers: z.array(text(MAX_ANSWER)).max(GRATITUDE_HINTS.length),
});

const answersOnlyForGratitude = (entry: { type: string; answers: string[] }) =>
  entry.type === "gratitude" || entry.answers.length === 0;

/** `owner` : le compte qui a écrit. Un brouillon ne part jamais dans un autre compte. */
export const SaveEntrySchema = fields.extend({ owner: z.uuid() }).refine(answersOnlyForGratitude);
export const SearchSchema = z.object({ query: text(MAX_QUERY) });
export const EntryIdSchema = z.object({ id });
export const FavoriteEntrySchema = z.object({ id, favorite: z.boolean() });

/** Page supprimée, gardée par l'écran le temps de pouvoir annuler. */
export const RestoreEntrySchema = fields
  .extend({ favorite: z.boolean(), createdAt: z.iso.datetime({ offset: true }) })
  .refine(answersOnlyForGratitude);

export type DeletedEntry = z.output<typeof RestoreEntrySchema>;
