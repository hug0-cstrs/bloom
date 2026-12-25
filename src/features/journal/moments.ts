import type { LocalDate } from "@/lib/dates";
import type { EntryType } from "./entry-types";
import type { Excerpt } from "./logic";

/** Une page du journal reprise dans le bilan de la semaine. */
export type Moment = {
  id: string;
  type: EntryType;
  favorite: boolean;
  date: LocalDate;
  createdAt: string;
  excerpt: Excerpt;
};

export const MAX_MOMENTS = 3;

const rank = ({ favorite, type }: Moment) => (favorite ? 0 : type === "gratitude" ? 1 : 2);

const byTime = (a: Moment, b: Moment) =>
  a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);

/**
 * Trois moments au plus, un par jour : les pages favorites d'abord, puis les gratitudes, puis les
 * plus récentes. Une page sans texte n'a rien à raconter ici. Rendus dans l'ordre de la semaine.
 */
export function pickMoments(pages: Moment[]): Moment[] {
  const days = new Set<LocalDate>();
  return pages
    .filter(({ excerpt }) => excerpt.title || excerpt.text || excerpt.answers.length > 0)
    .sort((a, b) => rank(a) - rank(b) || byTime(b, a))
    .filter(({ date }) => !days.has(date) && days.add(date))
    .slice(0, MAX_MOMENTS)
    .sort(byTime);
}
