import { BackLink } from "@/components/bloom/back-link";
import { ScreenHeader } from "@/components/bloom/layout";
import { MySpace } from "@/features/profile/my-space";
import { toFound, type FilledChapter } from "./library";
import { PageList } from "./page-list";
import { TarotGallery } from "./tarot-gallery";

export function ChapterScreen({ chapter }: { chapter: FilledChapter }) {
  return (
    <>
      <ScreenHeader
        illustration="theme"
        overline={<BackLink href="/grimoire">Grimoire</BackLink>}
        title={chapter.title}
        subtitle={chapter.intro}
        action={<MySpace />}
      />
      {chapter.slug === "tarot" ? (
        <TarotGallery pages={chapter.pages} />
      ) : (
        <PageList pages={chapter.pages.map(toFound)} heading="h2" />
      )}
    </>
  );
}
