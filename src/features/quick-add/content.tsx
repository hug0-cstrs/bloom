import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getMood } from "@/features/checkins/queries";
import { getHabits } from "@/features/habits/queries";
import { getProfile } from "@/features/profile/queries";
import { todayLocal } from "@/lib/dates";
import { QuickAddPanel } from "./panel";

/** À rendre sous `<Suspense>`. */
export async function QuickAddContent() {
  const { timeZone } = await getProfile();
  const date = todayLocal(timeZone);
  const [mood, habits] = await Promise.all([getMood(date), getHabits(date)]);

  return (
    <QuickAddPanel
      // Un nouveau jour repart d'une feuille neuve.
      key={date}
      date={date}
      mood={mood}
      water={habits?.find((habit) => habit.isWater) ?? null}
      habits={habits?.filter((habit) => !habit.isWater) ?? []}
    />
  );
}

export function QuickAddSkeleton() {
  return (
    <SkeletonGroup className="space-y-5">
      <Skeleton className="h-12 rounded-2xl" />
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-3xl" />
        ))}
      </div>
    </SkeletonGroup>
  );
}
