import { ChecklistSkeleton, SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { HabitRow, NoHabits } from "@/features/habits/habit-row";
import { getHabits } from "@/features/habits/queries";
import { getProfile } from "@/features/profile/queries";
import { routineMoment } from "@/features/routines/logic";
import { getRoutine } from "@/features/routines/queries";
import { RoutineCard } from "@/features/routines/routine-card";
import { PrioritiesCard } from "@/features/tasks/priorities-card";
import { getPriorities } from "@/features/tasks/queries";
import { todayLocal } from "@/lib/dates";

/**
 * Priorités, routine et habitudes. Leur hauteur dépend de la journée : elles arrivent
 * ensemble, pour qu'aucune ne pousse les autres. À rendre sous `<Suspense>`.
 */
export async function DayCards() {
  const { timeZone } = await getProfile();
  const now = new Date();
  const date = todayLocal(timeZone, now);
  const moment = routineMoment(now, timeZone);
  const [tasks, routine, habits] = await Promise.all([
    getPriorities(date),
    moment && getRoutine(moment, date),
    getHabits(date),
  ]);

  return (
    <>
      <div className="grid grid-cols-1 lg:col-span-7 lg:self-start lg:last:col-span-12">
        <PrioritiesCard date={date} tasks={tasks} />
      </div>
      {(routine || habits?.length !== 0) && (
        <div className="grid grid-cols-1 content-start gap-4 lg:col-span-5">
          {routine && <RoutineCard routine={routine} />}
          {habits === null && <NoHabits />}
          {habits && habits.length > 0 && <HabitRow key={date} date={date} habits={habits} />}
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
    </SkeletonGroup>
  );
}
