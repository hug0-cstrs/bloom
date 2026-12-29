import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getChapters, getPage } from "@/features/grimoire/library";
import { RitualPlayer } from "@/features/grimoire/ritual-player";

type Props = PageProps<"/grimoire/[chapter]/[slug]/lecture">;

export const generateStaticParams = () =>
  getChapters().flatMap(({ slug: chapter, pages }) =>
    pages.filter(({ ritual }) => ritual).map(({ slug }) => ({ chapter, slug })),
  );

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { chapter, slug } = await params;
  return { title: getPage(chapter, slug)?.title ?? "Page introuvable" };
}

/** Seules les fiches qui décrivent un rituel jouable ont un lecteur. */
export default async function RitualPlayerPage({ params }: Props) {
  const { chapter, slug } = await params;
  const page = getPage(chapter, slug);
  if (!page?.ritual) notFound();
  const { title, href, illustration = "grimoire-livre", ritual } = page;
  return <RitualPlayer ritual={{ title, href, illustration, ...ritual }} />;
}
