import "server-only";
import type { MDXContent } from "mdx/types";
import { fr } from "@/lib/typography";
import { fold } from "@/lib/fold";
import * as content from "../../../content/grimoire";
import { CHAPTERS, type ChapterSlug } from "./chapters";
import { pageSchema, type PageInfo } from "./schemas";
import type { FoundPage } from "./search";

export type GrimoirePage = PageInfo & {
  chapter: ChapterSlug;
  slug: string;
  href: string;
  Content: MDXContent;
};

function read(chapter: ChapterSlug): GrimoirePage[] {
  const files = content.pages[chapter] ?? {};
  return Object.entries(files).map(([slug, file]) => {
    const parsed = pageSchema.safeParse(file.fiche);
    if (!parsed.success) {
      throw new Error(`Fiche ${chapter}/${slug} : ${parsed.error.message}`);
    }
    const info = parsed.data;
    return {
      ...info,
      title: fr(info.title),
      subtitle: fr(info.subtitle),
      summary: fr(info.summary),
      ritual: info.ritual && {
        ...info.ritual,
        steps: info.ritual.steps.map(fr),
        farewell: fr(info.ritual.farewell),
      },
      card: info.card && { ...info.card, question: fr(info.card.question) },
      chapter,
      slug,
      href: `/grimoire/${chapter}/${slug}`,
      Content: file.default,
    };
  });
}

/** Lu et validé une seule fois, au chargement : une fiche mal remplie arrête le build. */
const LIBRARY = (Object.keys(CHAPTERS) as ChapterSlug[])
  .map((slug) => ({ slug, ...CHAPTERS[slug], intro: fr(CHAPTERS[slug].intro), pages: read(slug) }))
  .filter(({ pages }) => pages.length > 0);
export type FilledChapter = (typeof LIBRARY)[number];

export const getChapters = () => LIBRARY;
export const getChapter = (slug: string) => LIBRARY.find((chapter) => chapter.slug === slug);
export const getPage = (chapter: string, slug: string) =>
  getChapter(chapter)?.pages.find((page) => page.slug === slug);

/** Les fiches juste avant et juste après, dans l'ordre du chapitre. */
export function getNeighbours({ chapter, slug }: GrimoirePage) {
  const pages = getChapter(chapter)?.pages ?? [];
  const index = pages.findIndex((page) => page.slug === slug);
  return { previous: pages[index - 1], next: pages[index + 1] };
}

/** `key` : « chapitre/fiche », comme en base. */
export function findPage(key: string): GrimoirePage | undefined {
  const [chapter = "", slug = ""] = key.split("/");
  return getPage(chapter, slug);
}

/** Ce que la recherche emporte sur l'appareil : jamais le texte des fiches. */
export function toFound({
  href,
  title,
  summary,
  illustration,
  chapter,
  tags,
}: GrimoirePage): FoundPage {
  return {
    href,
    title,
    summary,
    illustration,
    chapter,
    words: fold([title, summary, CHAPTERS[chapter].title, ...tags].join(" ")),
  };
}
