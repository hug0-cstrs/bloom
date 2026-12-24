import { formatMonthFr, isLocalDate, type LocalDate } from "@/lib/dates";
import { ENTRY_TYPE_IDS, type EntryType } from "./entry-types";
import { PAGE_SIZE } from "./logic";

/** L'API ne rend pas plus de 1 000 lignes à la fois. */
export const MAX_PAGES = Math.floor(999 / PAGE_SIZE);

const FIRST_DAY = "2000-01-01";

export type Filter = "tout" | "favoris" | EntryType;

export type ListView = {
  filter: Filter;
  /** Journée choisie dans le calendrier. Elle montre toutes ses pages, sans autre filtre. */
  day: LocalDate | null;
  /** Premier jour du mois affiché dans le calendrier. */
  month: LocalDate;
  /** « Voir plus » ajoute des pages à la liste. */
  pages: number;
};

const monthOf = (date: LocalDate): LocalDate => `${date.slice(0, 7)}-01`;

function pastDay(value: unknown, today: LocalDate): LocalDate | null {
  return typeof value === "string" && isLocalDate(value) && value >= FIRST_DAY && value <= today
    ? value
    : null;
}

/** Adresse modifiable à la main : une valeur inconnue ou à venir retombe sur la liste entière. */
export function readListView(
  params: Record<string, string | string[] | undefined>,
  today: LocalDate,
): ListView {
  const day = pastDay(params.jour, today);
  const count = Number(params.pages);
  return {
    filter: day
      ? "tout"
      : params.favoris === "1"
        ? "favoris"
        : (ENTRY_TYPE_IDS.find((id) => id === params.type) ?? "tout"),
    day,
    month: monthOf(day ?? pastDay(`${String(params.mois)}-01`, today) ?? today),
    pages: Number.isInteger(count) ? Math.min(Math.max(count, 1), MAX_PAGES) : 1,
  };
}

export function listHref(
  { filter = "tout", day, month, pages = 1 }: Partial<ListView>,
  today: LocalDate,
): string {
  const query = new URLSearchParams();
  if (filter === "favoris") query.set("favoris", "1");
  else if (filter !== "tout") query.set("type", filter);
  if (day) query.set("jour", day);
  else if (month && month !== monthOf(today)) query.set("mois", month.slice(0, 7));
  if (pages > 1) query.set("pages", String(pages));
  return query.size > 0 ? `/journal?${query}` : "/journal";
}

/** « Météo intérieure d'avril », « Météo intérieure de mars 2025 ». */
export function monthTitle(month: LocalDate, today: LocalDate): string {
  const label = formatMonthFr(month);
  const name = month.slice(0, 4) === today.slice(0, 4) ? label.split(" ")[0]! : label;
  return `Météo intérieure ${/^[ao]/.test(name) ? "d'" : "de "}${name}`;
}
