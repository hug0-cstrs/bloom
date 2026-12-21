import { cn } from "cn";
import { Suspense } from "react";
import { MoodCard, MoodCardSkeleton } from "@/features/checkins/mood-card";
import { MoonCard, MoonCardSkeleton } from "@/features/moon/moon-card";
import { RemindersCard } from "@/features/onboarding/reminders-card";
import { DayPlan, DayPlanSkeleton } from "@/features/planning/day-plan";
import { DayCards, DayCardsSkeleton } from "@/features/today/day-cards";
import { TodayHeader, TodayHeaderSkeleton } from "@/features/today/header";

/** Le planning passe à droite quand la largeur le permet. Sur téléphone, il a son onglet. */
const PAGE = "grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start";
const BENTO = "grid grid-cols-1 gap-4 lg:grid-cols-12";
/** Les cartes d'une même rangée ont la même hauteur. */
const CELL = "grid grid-cols-1";

/**
 * Aujourd'hui. La salutation peut tenir sur deux lignes : les cartes attendent l'en-tête,
 * pour qu'il ne les pousse pas. Chacune arrive ensuite à la place de son squelette.
 */
export default function TodayPage() {
  return (
    <>
      <Suspense fallback={<TodaySkeleton />}>
        <TodayHeader />
        <div className={PAGE}>
          <div className={BENTO}>
            <div className={cn(CELL, "lg:col-span-7")}>
              <Suspense fallback={<MoodCardSkeleton />}>
                <MoodCard />
              </Suspense>
            </div>
            <div className={cn(CELL, "lg:col-span-5")}>
              <Suspense fallback={<MoonCardSkeleton />}>
                <MoonCard />
              </Suspense>
            </div>
            <Suspense fallback={<DayCardsSkeleton />}>
              <DayCards />
            </Suspense>
            <div className={cn(CELL, "empty:hidden lg:col-span-12")}>
              <RemindersCard />
            </div>
          </div>
          <div className="hidden lg:block">
            <Suspense fallback={<DayPlanSkeleton />}>
              <DayPlan />
            </Suspense>
          </div>
        </div>
      </Suspense>
    </>
  );
}

function TodaySkeleton() {
  return (
    <>
      <TodayHeaderSkeleton />
      <div className={PAGE}>
        <div className={BENTO}>
          <div className={cn(CELL, "lg:col-span-7")}>
            <MoodCardSkeleton />
          </div>
          <div className={cn(CELL, "lg:col-span-5")}>
            <MoonCardSkeleton />
          </div>
          <DayCardsSkeleton />
        </div>
        <div className="hidden lg:block">
          <DayPlanSkeleton />
        </div>
      </div>
    </>
  );
}
