import Link from "next/link";
import { Suspense } from "react";
import { Illustration } from "@/components/bloom/illustration";
import { SectionHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { CardFlip } from "./card-flip";
import { CardBack, NightPanel } from "./draw-card";
import { pageKey } from "./marks";
import { getDraw } from "./queries";
import { TarotCard } from "./tarot-card";

/** Le tirage du jour, en tête du chapitre Tarot. */
export function DailyDraw() {
  return (
    <section aria-label="Tirage du jour">
      <SectionHeader title="Tirage du jour" />
      <NightPanel className="mt-4">
        <Suspense fallback={<DrawSkeleton />}>
          <TodayCard />
        </Suspense>
      </NightPanel>
    </section>
  );
}

async function TodayCard() {
  const draw = await getDraw();
  const page = draw?.page;
  return (
    <CardFlip
      back={<CardBack />}
      draw={
        draw && page?.card
          ? {
              key: pageKey(page),
              title: page.title,
              question: page.card.question,
              href: page.href,
              journal: `/journal/${draw.id}`,
              face: (
                <TarotCard
                  number={page.card.number}
                  illustration={page.illustration}
                  priority
                  sizes="180px"
                  // Moins assombrie que les planches de nuit : c'est elle qu'on regarde.
                  className="size-full [&_img]:brightness-90!"
                >
                  {page.title}
                </TarotCard>
              ),
            }
          : null
      }
    />
  );
}

/** Mêmes hauteurs que la carte et son texte, tirée ou non. */
function DrawSkeleton() {
  return (
    <SkeletonGroup className="flex flex-col items-center gap-5 sm:flex-row sm:gap-8">
      <Skeleton className="aspect-5/9 h-auto w-36 shrink-0 rounded-2xl lg:w-48" />
      <div className="flex min-h-52 w-full flex-col items-center justify-center gap-3 sm:items-start">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-5 w-64 max-w-full" />
      </div>
    </SkeletonGroup>
  );
}

/** À l'accueil du grimoire : la carte qui attend, ou celle du jour. */
export function DrawTeaser() {
  return (
    <section aria-label="Tirage du jour" className="mt-8 space-y-4">
      <SectionHeader
        title="Tirage du jour"
        detail={<span className="type-overline">Arcane quotidien</span>}
      />
      <Suspense fallback={<Skeleton className="h-38 rounded-3xl" />}>
        <TeaserCard />
      </Suspense>
    </section>
  );
}

async function TeaserCard() {
  const page = (await getDraw())?.page;
  return (
    <NightPanel className="relative flex min-h-38 items-center gap-4 transition-[scale] duration-200 ease-soft active:scale-98">
      <div className="min-w-0 flex-1">
        <p className="type-overline text-gold">{page ? "Ta carte du jour" : "Carte mystère"}</p>
        <h3 className="mt-1 type-section">
          <Link
            href="/grimoire/tarot"
            className="after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {page ? page.title : "Une carte t’attend"}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {page?.card ? page.card.keywords.join(" · ") : "Un message doux pour éclairer ta journée"}
        </p>
      </div>
      <span aria-hidden="true" className="h-28 w-20 shrink-0">
        {page?.illustration ? (
          <Illustration
            name={page.illustration}
            sizes="80px"
            className="size-full rounded-2xl border border-gold object-cover dark:brightness-90"
          />
        ) : (
          <CardBack />
        )}
      </span>
    </NightPanel>
  );
}
