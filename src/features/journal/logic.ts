import { GRATITUDE_HINTS, type EntryType } from "./entry-types";

/** Mêmes limites que la base. */
export const MAX_TITLE = 200;
export const MAX_CONTENT = 50_000;
export const MAX_ANSWER = 500;

/** Longueur d'une recherche. */
export const MAX_QUERY = 100;

/** Pages ajoutées à la liste par « Voir plus ». */
export const PAGE_SIZE = 30;

/** Ce qui s'écrit dans une page. */
export type EntryText = {
  type: EntryType;
  /** Facultatif : vide quand la page n'en a pas. */
  title: string;
  content: string;
  /** Trois réponses pour la gratitude, sinon vide. */
  answers: string[];
  keywords: string[];
};

function answersFor(type: EntryType, answers: string[] = []): string[] {
  return type === "gratitude" ? GRATITUDE_HINTS.map((_, index) => answers[index] ?? "") : [];
}

export function toEntryText(
  type: EntryType,
  { title = "", content = "", answers, keywords = [] }: Partial<Omit<EntryText, "type">> = {},
): EntryText {
  return { type, title, content, answers: answersFor(type, answers), keywords };
}

export function isBlank({ title, content, answers, keywords }: EntryText): boolean {
  return [title, content, ...answers, ...keywords].every((part) => part.trim() === "");
}

export function sameText(a: EntryText, b: EntryText): boolean {
  return (
    a.type === b.type &&
    a.title === b.title &&
    a.content === b.content &&
    a.answers.join("\0") === b.answers.join("\0") &&
    a.keywords.join("\0") === b.keywords.join("\0")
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
  return content.length > MAX_CONTENT
    ? null
    : toEntryText(type, { title: text.title, content, keywords: text.keywords });
}

const INTENTIONS_TITLE = "Mes intentions de la semaine";

/** Écrit dans la page d'intentions. Son titre vient avec les premiers mots, et part avec eux. */
export function withIntentions(text: EntryText, content: string): EntryText {
  const title =
    text.title === "" && text.content === "" && content.trim() !== ""
      ? INTENTIONS_TITLE
      : content === "" && text.title === INTENTIONS_TITLE
        ? ""
        : text.title;
  return { ...text, title, content };
}

/** Aperçu dans la liste : le titre, les réponses de la gratitude, puis le début du texte. */
export type Excerpt = { title: string; answers: string[]; text: string };

const EXCERPT_LENGTH = 240;

export function excerptOf({ title, content, answers }: EntryText): Excerpt {
  const text = content.trim().replace(/\s+/g, " ");
  return {
    title: title.trim(),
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
