import { cn } from "cn";
import { ChecklistSkeleton, SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { GardenCard } from "@/features/garden/garden-card";
import { getGarden } from "@/features/garden/queries";
import { HabitRow, NoHabits } from "@/features/habits/habit-row";
import { getHabits } from "@/features/habits/queries";
import { getProfile } from "@/features/profile/queries";
import { ReviewCard } from "@/features/review/review-card";
import { routineMoment } from "@/features/routines/logic";
import { getRoutine } from "@/features/routines/queries";
import { ResetCard } from "@/features/routines/reset-card";
import { RoutineCard } from "@/features/routines/routine-card";
import { PrioritiesCard } from "@/features/tasks/priorities-card";
import { getPriorities } from "@/features/tasks/queries";
import { isoDow, todayLocal } from "@/lib/dates";

/**
 * Priorités, routine, habitudes et jardin. Leur hauteur dépend de la journée : elles arrivent
 * ensemble, pour qu'aucune ne pousse les autres. À rendre sous `<Suspense>`.
 */
export async function DayCards() {
  const { timeZone } = await getProfile();
  const now = new Date();
  const date = todayLocal(timeZone, now);
  const moment = routineMoment(now, timeZone);
  const [tasks, routine, reset, habits, garden] = await Promise.all([
    getPriorities(date),
    moment && getRoutine(moment, date),
    getRoutine("sunday_reset", date),
    getHabits(date),
    getGarden(date),
  ]);
  const hasSide = Boolean(routine) || habits?.length !== 0;

  return (
    <>
      <div
        className={cn(
          "grid grid-cols-1 lg:self-start",
          hasSide ? "lg:col-span-7" : "lg:col-span-12",
        )}
      >
        <PrioritiesCard date={date} tasks={tasks} />
      </div>
      {hasSide && (
        <div className="grid grid-cols-1 content-start gap-4 lg:col-span-5">
          {routine && <RoutineCard routine={routine} />}
          {habits === null && <NoHabits />}
          {habits && habits.length > 0 && <HabitRow key={date} date={date} habits={habits} />}
        </div>
      )}
      {/* Une seule invitation : le Sunday Reset commence par le bilan. */}
      {(reset?.next || isoDow(date) === 7) && (
        <div className="lg:col-span-12">
          {reset?.next ? <ResetCard routine={reset} /> : <ReviewCard />}
        </div>
      )}
      {/* Sans aucune habitude, la carte du dessus invite déjà à semer la première. */}
      {habits && (
        <div className="lg:col-span-12">
          <GardenCard blooms={garden.blooms} />
        </div>
      )}
    </>
  );
}

export function DayCardsSkeleton() {
  return (
    <SkeletonGroup className="grid grid-cols-1 gap-4 lg:col-span-12 lg:grid-cols-[7fr_5fr]">
      <ChecklistSkeleton />
      <div className="flex gap-3 overflow-hidden pt-9 lg:flex-wrap">
        {[0, 1, 2].map((chip) => (
          <Skeleton key={chip} className="h-14 w-40 shrink-0 rounded-full" />
        ))}
      </div>
      <Skeleton className="h-58 rounded-3xl lg:col-span-2 lg:h-42" />
    </SkeletonGroup>
  );
}
