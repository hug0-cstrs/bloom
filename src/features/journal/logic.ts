import { GRATITUDE_HINTS, type EntryType } from "./entry-types";

/** Mêmes limites que la base. */
export const MAX_CONTENT = 50_000;
export const MAX_ANSWER = 500;

/** Pages ajoutées à la liste par « Voir plus ». */
export const PAGE_SIZE = 30;

/** Ce qui s'écrit dans une page. `answers` : trois réponses pour la gratitude, sinon vide. */
export type EntryText = { type: EntryType; content: string; answers: string[] };

function answersFor(type: EntryType, answers: string[] = []): string[] {
  return type === "gratitude" ? GRATITUDE_HINTS.map((_, index) => answers[index] ?? "") : [];
}

export function toEntryText(type: EntryType, content = "", answers: string[] = []): EntryText {
  return { type, content, answers: answersFor(type, answers) };
}

export function isBlank({ content, answers }: EntryText): boolean {
  return [content, ...answers].every((part) => part.trim() === "");
}

export function sameText(a: EntryText, b: EntryText): boolean {
  return (
    a.type === b.type && a.content === b.content && a.answers.join("\0") === b.answers.join("\0")
  );
}

/**
 * Change le type sans rien perdre : en quittant la gratitude, ses réponses passent au début du
 * texte. `null` : le texte serait trop long, le type ne change pas.
 */
export function changeType(text: EntryText, type: EntryType): EntryText | null {
  if (type === text.type) return text;
  const moved = text.answers.filter((answer) => answer.trim() !== "");
  const content = [...moved, ...(text.content ? [text.content] : [])].join("\n");
  return content.length > MAX_CONTENT ? null : toEntryText(type, content);
}

/** Extrait affiché dans la liste : les réponses de la gratitude, puis le début du texte. */
export type Excerpt = { answers: string[]; text: string };

const EXCERPT_LENGTH = 240;

export function excerptOf({ content, answers }: EntryText): Excerpt {
  const text = content.trim().replace(/\s+/g, " ");
  return {
    answers: answers.map((answer) => answer.trim()).filter(Boolean),
    text: text.length > EXCERPT_LENGTH ? `${text.slice(0, EXCERPT_LENGTH).trimEnd()}…` : text,
  };
}

/**
 * Adresse d'une nouvelle page. L'identifiant est choisi tout de suite : enregistrer deux fois
 * la même page ne peut pas la créer en double. À appeler au clic.
 */
export function newEntryPath(type: EntryType): string {
  const path = `/journal/${crypto.randomUUID()}`;
  return type === "note" ? path : `${path}?type=${type}`;
}
