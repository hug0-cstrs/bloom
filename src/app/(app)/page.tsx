import { Suspense } from "react";
import { MoodCard, MoodCardSkeleton } from "@/features/checkins/mood-card";
import { MoonCard, MoonCardSkeleton } from "@/features/moon/moon-card";
import { DayCards, DayCardsSkeleton } from "@/features/today/day-cards";
import { TodayHeader, TodayHeaderSkeleton } from "@/features/today/header";
import { RefreshOnReturn } from "@/features/today/refresh-on-return";

const GRID = "grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start";

/**
 * Aujourd'hui. La salutation peut tenir sur deux lignes : les cartes attendent l'en-tête,
 * pour qu'il ne les pousse pas. Chacune arrive ensuite à la place de son squelette.
 */
export default function TodayPage() {
  return (
    <>
      <RefreshOnReturn />
      <Suspense fallback={<TodaySkeleton />}>
        <TodayHeader />
        <div className={GRID}>
          <Suspense fallback={<MoodCardSkeleton />}>
            <MoodCard />
          </Suspense>
          <Suspense fallback={<MoonCardSkeleton />}>
            <MoonCard />
          </Suspense>
          <Suspense fallback={<DayCardsSkeleton />}>
            <DayCards />
          </Suspense>
        </div>
      </Suspense>
    </>
  );
}

function TodaySkeleton() {
  return (
    <>
      <TodayHeaderSkeleton />
      <div className={GRID}>
        <MoodCardSkeleton />
        <MoonCardSkeleton />
        <DayCardsSkeleton />
      </div>
    </>
  );
}
