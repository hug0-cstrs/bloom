import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChapterScreen } from "@/features/grimoire/chapter-screen";
import { getChapter, getChapters } from "@/features/grimoire/library";

type Props = PageProps<"/grimoire/[chapter]">;

export const generateStaticParams = () => getChapters().map(({ slug }) => ({ chapter: slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getChapter((await params).chapter)?.title ?? "Page introuvable" };
}

export default async function ChapterPage({ params }: Props) {
  const chapter = getChapter((await params).chapter);
  if (!chapter) notFound();
  return <ChapterScreen chapter={chapter} />;
}
