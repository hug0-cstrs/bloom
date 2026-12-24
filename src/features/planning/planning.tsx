import type { ReactNode } from "react";
import { ScreenHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { MySpace } from "@/features/profile/my-space";
import { getProfile } from "@/features/profile/queries";
import {
  addLocalDays,
  formatLongFr,
  formatMonthFr,
  formatWeekdayFr,
  todayLocal,
  weekDays,
} from "@/lib/dates";
import { moonOn } from "@/lib/moon";
import { PlanningBoard } from "./board";
import type { PlanDay } from "./logic";
import { readPlanningParams } from "./params";
import { getPlan, getPlanTarget, getUnscheduled } from "./queries";

/** À rendre sous `<Suspense>`. */
export async function Planning({ searchParams }: Pick<PageProps<"/planning">, "searchParams">) {
  const [{ timeZone }, params] = await Promise.all([getProfile(), searchParams]);
  const today = todayLocal(timeZone);
  const { date: asked, view, ...ids } = readPlanningParams(params, today);
  const target = await getPlanTarget(ids, today, timeZone);
  const date = target?.date ?? asked;
  const dates = weekDays(date);
  const [plan, unscheduled] = await Promise.all([
    getPlan(dates, timeZone),
    getUnscheduled(today, timeZone),
  ]);
  const days = dates.map((day): PlanDay => {
    const { name, illumination, waxing } = moonOn(day, timeZone);
    return {
      date: day,
      label: formatLongFr(day),
      weekday: formatWeekdayFr(day),
      day: Number(day.slice(8)),
      moon: { name, illumination, waxing },
      items: plan.get(day) ?? [],
    };
  });

  return (
    <>
      <PlanningHeader overline={formatMonthFr(date)} />
      <PlanningBoard
        key={dates[0]}
        days={days}
        unscheduled={unscheduled}
        today={today}
        selected={date}
        view={view}
        previous={addLocalDays(date, -7)}
        next={addLocalDays(date, 7)}
        target={target}
      />
    </>
  );
}

function PlanningHeader({ overline }: { overline: ReactNode }) {
  return (
    <ScreenHeader illustration="theme" overline={overline} title="Planning" action={<MySpace />} />
  );
}

/** Mêmes hauteurs que l'écran : seul le contenu de la journée peut changer de taille. */
export function PlanningSkeleton() {
  return (
    <>
      <PlanningHeader overline={<Skeleton className="h-4 w-32" />} />
      <SkeletonGroup>
        <div className="flex h-13 items-center justify-end">
          <Skeleton className="h-13 w-44 rounded-full" />
        </div>
        <div className="mt-2 grid grid-cols-7 gap-1">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="h-24 rounded-3xl" />
          ))}
        </div>
        <Skeleton className="mt-6 h-7 w-52" />
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex gap-3">
              <Skeleton className="mt-5 h-4 w-14 shrink-0" />
              <Skeleton className="h-19 flex-1 rounded-3xl" />
            </div>
          ))}
        </div>
      </SkeletonGroup>
    </>
  );
}
