import { BloomCard } from "@/components/bloom/card";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfile } from "@/features/profile/queries";
import { todayLocal } from "@/lib/dates";
import { DayPlanCard } from "./day-plan-card";
import { getPlan } from "./queries";

/** À rendre sous `<Suspense>`. */
export async function DayPlan() {
  const { timeZone } = await getProfile();
  const today = todayLocal(timeZone);
  return <DayPlanCard items={(await getPlan([today], timeZone)).get(today) ?? []} />;
}

export function DayPlanSkeleton() {
  return (
    <SkeletonGroup>
      <BloomCard>
        <Skeleton className="h-7 w-40" />
        <div className="mt-4 space-y-3">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex gap-3">
              <Skeleton className="mt-3 h-4 w-14 shrink-0" />
              <Skeleton className="h-14.5 flex-1 rounded-2xl" />
            </div>
          ))}
        </div>
      </BloomCard>
    </SkeletonGroup>
  );
}
