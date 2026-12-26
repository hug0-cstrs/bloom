import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { ChoresStep } from "@/features/chores/chores-screen";
import { IntentionStep } from "@/features/journal/intention-step";
import { MealsStep } from "@/features/meals/meals-step";
import { WeekStep } from "@/features/planning/week-step";
import { getProfile } from "@/features/profile/queries";
import { ReviewStep } from "@/features/review/review-step";
import { todayLocal, type LocalDate } from "@/lib/dates";
import { resetWeeks } from "./logic";
import { getRoutinePlay } from "./queries";
import { RoutinePlayer } from "./routine-player";
import type { StepGuide } from "./schemas";

export async function RoutinePlayerScreen({
  params,
}: Pick<PageProps<"/routines/[id]/lecture">, "params">) {
  const [{ id }, { timeZone }] = await Promise.all([params, getProfile()]);
  const date = todayLocal(timeZone);
  const routine = await getRoutinePlay(id, date);
  if (!routine) notFound();
  // Un nouveau jour repart de la progression enregistrée pour ce jour-là.
  const guides = Object.fromEntries(
    routine.steps.flatMap(({ opens }) =>
      opens
        ? [
            [
              opens,
              <Suspense key={opens} fallback={<GuideSkeleton />}>
                <Guide opens={opens} date={date} timeZone={timeZone} />
              </Suspense>,
            ],
          ]
        : [],
    ),
  ) as Partial<Record<StepGuide, ReactNode>>;
  return <RoutinePlayer key={date} routine={routine} date={date} guides={guides} />;
}

function Guide({ opens, date, timeZone }: { opens: StepGuide; date: LocalDate; timeZone: string }) {
  const { told, ahead } = resetWeeks(date);
  if (opens === "review") return <ReviewStep monday={told[0]!} today={date} />;
  if (opens === "chores") return <ChoresStep today={date} />;
  if (opens === "meals") return <MealsStep days={ahead} today={date} />;
  if (opens === "planning") return <WeekStep days={ahead} today={date} timeZone={timeZone} />;
  return <IntentionStep date={date} />;
}

function GuideSkeleton() {
  return (
    <SkeletonGroup>
      <Skeleton className="h-44 rounded-2xl" />
    </SkeletonGroup>
  );
}

export function PlayerSkeleton() {
  return (
    <SkeletonGroup className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-safe-4 pb-safe-6">
      <div className="flex items-center justify-between">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="size-11 rounded-full" />
      </div>
      <div className="flex flex-1 items-center justify-center">
        <Skeleton className="size-56 rounded-full" />
      </div>
      <Skeleton className="h-44 rounded-3xl" />
    </SkeletonGroup>
  );
}
