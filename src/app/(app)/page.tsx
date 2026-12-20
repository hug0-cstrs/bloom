import { Suspense } from "react";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState } from "@/components/bloom/layout";
import { MoodCard, MoodCardSkeleton } from "@/features/checkins/mood-card";
import { MoonCard, MoonCardSkeleton } from "@/features/moon/moon-card";
import { TodayHeader, TodayHeaderSkeleton } from "@/features/today/header";
import { RefreshOnReturn } from "@/features/today/refresh-on-return";

/** Aujourd'hui. Chaque carte arrive dès qu'elle est prête, à la place de son squelette. */
export default function TodayPage() {
  return (
    <>
      <RefreshOnReturn />
      <Suspense fallback={<TodayHeaderSkeleton />}>
        <TodayHeader />
      </Suspense>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Suspense fallback={<MoodCardSkeleton />}>
          <MoodCard />
        </Suspense>
        <Suspense fallback={<MoonCardSkeleton />}>
          <MoonCard />
        </Suspense>
        <BloomCard>
          <EmptyState
            title="Ton espace est ouvert"
            description="Tes priorités, tes routines et tes habitudes arrivent bientôt."
            illustration="porte-onboarding"
          />
        </BloomCard>
      </div>
    </>
  );
}
