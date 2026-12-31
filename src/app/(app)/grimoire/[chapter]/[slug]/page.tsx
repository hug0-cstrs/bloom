import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getChapters, getPage } from "@/features/grimoire/library";
import { PageScreen } from "@/features/grimoire/page-screen";
import { PageTurn } from "@/features/grimoire/page-turn";

type Props = PageProps<"/grimoire/[chapter]/[slug]">;

export const generateStaticParams = () =>
  getChapters().flatMap(({ slug: chapter, pages }) => pages.map(({ slug }) => ({ chapter, slug })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { chapter, slug } = await params;
  return { title: getPage(chapter, slug)?.title ?? "Page introuvable" };
}

export default async function GrimoireEntryPage({ params }: Props) {
  const { chapter, slug } = await params;
  const page = getPage(chapter, slug);
  if (!page) notFound();
  return (
    <PageTurn>
      <PageScreen page={page} />
    </PageTurn>
  );
}
