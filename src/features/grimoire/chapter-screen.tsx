import { BackLink } from "@/components/bloom/back-link";
import { ScreenHeader, SectionHeader } from "@/components/bloom/layout";
import { MySpace } from "@/features/profile/my-space";
import { CurrentSky } from "./current-sky";
import { DailyDraw } from "./daily-draw";
import { toFound, type FilledChapter } from "./library";
import { MySign } from "./my-sign";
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
        <>
          <DailyDraw />
          <SectionHeader title="Les 22 arcanes" className="mt-8 mb-4" />
          <TarotGallery pages={chapter.pages} />
        </>
      ) : chapter.slug === "astrologie" ? (
        <>
          <MySign />
          <CurrentSky />
          <SectionHeader title="Les 12 signes" className="mt-8 mb-4" />
          <PageList pages={chapter.pages.map(toFound)} heading="h3" />
        </>
      ) : (
        <PageList pages={chapter.pages.map(toFound)} heading="h2" />
      )}
    </>
  );
}
