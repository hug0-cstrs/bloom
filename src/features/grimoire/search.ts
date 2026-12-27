import type { IllustrationName } from "@/components/bloom/illustration";
import { fold } from "@/lib/fold";
import type { ChapterSlug } from "./chapters";

export type FoundPage = {
  href: string;
  title: string;
  summary: string;
  chapter: ChapterSlug;
  illustration?: IllustrationName;
  /** Titre, résumé, chapitre et mots proches, sans accents ni majuscules. */
  words: string;
};

const SMALL = new Set(["avec", "aux", "dans", "des", "les", "mes", "par", "pour", "sur", "une"]);
const split = (text: string) => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** « violettes » trouve « violet », et « viol » aussi. */
const close = (typed: string, word: string) =>
  word.startsWith(typed) || (word.length >= 4 && typed.startsWith(word));

/** Fiches où chaque mot tapé se retrouve ; celles dont le titre répond passent devant. */
export function searchPages(pages: FoundPage[], query: string): FoundPage[] {
  const typed = split(fold(query)).filter((word) => word.length > 1 && !SMALL.has(word));
  if (typed.length === 0) return [];
  const matches = (text: string) => {
    const words = split(text);
    return typed.every((part) => words.some((word) => close(part, word)));
  };
  const found = pages.filter(({ words }) => matches(words));
  const byTitle = found.filter(({ title }) => matches(fold(title)));
  return [...byTitle, ...found.filter((page) => !byTitle.includes(page))];
}
