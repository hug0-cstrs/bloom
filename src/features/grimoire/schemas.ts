import { z } from "zod";
import illustrations from "@/lib/illustrations.json";
import type { IllustrationName } from "@/components/bloom/illustration";
import { ENTRY_TYPE_IDS } from "@/features/journal/entry-types";
import { MAX_NOTE } from "./marks";
import { RISKS } from "./precautions";

const text = (max: number) => z.string().trim().min(1).max(max);

/** `export const fiche` de chaque fichier de `content/grimoire`. Une erreur arrête le build. */
export const pageSchema = z.strictObject({
  title: text(40),
  /** Sous le titre : ce que c'est, sans poésie. */
  subtitle: text(60),
  summary: text(120),
  /** Mots qu'on pourrait chercher et qui ne sont pas déjà dans le titre ou le résumé. */
  tags: z.array(text(30)).min(2).max(10),
  correspondences: z.record(text(20), text(40)).default({}),
  illustration: z
    .custom<IllustrationName>((name) => typeof name === "string" && name in illustrations)
    .optional(),
  /** Toujours écrit, même vide : l'auteur s'est posé la question. */
  precautions: z.strictObject({
    risks: z.array(z.enum(RISKS)),
    notes: z.array(text(200)).max(3).default([]),
  }),
  /** Rituel jouable étape par étape. La fiche affiche les mêmes étapes avec `<Etapes>`. */
  ritual: z
    .strictObject({
      steps: z.array(text(140)).min(2).max(8),
      /** Dit à la fin. */
      farewell: text(80),
      /** Type de la page de journal proposée à la fin. */
      journal: z.enum(ENTRY_TYPE_IDS),
    })
    .optional(),
  /** Carte du tarot. `<Question>` affiche la question dans la fiche. */
  card: z
    .strictObject({
      /** Absent pour le Mat. */
      number: z
        .string()
        .regex(/^[IVX]{1,5}$/)
        .optional(),
      keywords: z.array(text(20)).length(3),
      question: text(120),
    })
    .optional(),
});
export type PageInfo = z.infer<typeof pageSchema>;

/** « chapitre/fiche ». L'action vérifie ensuite que la fiche existe. */
const page = z.string().regex(/^[a-z-]{1,40}\/[a-z0-9-]{1,60}$/);

export const FavoritePageSchema = z.object({ page, favorite: z.boolean() });
/** `owner` : le compte qui a écrit. Un brouillon ne part jamais vers un autre. */
export const SaveNoteSchema = z.object({
  owner: z.uuid(),
  page,
  content: z.string().max(MAX_NOTE),
});
