import { notFound } from "next/navigation";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfile } from "@/features/profile/queries";
import { todayLocal } from "@/lib/dates";
import { getRoutinePlay } from "./queries";
import { RoutinePlayer } from "./routine-player";

export async function RoutinePlayerScreen({
  params,
}: Pick<PageProps<"/routines/[id]/lecture">, "params">) {
  const [{ id }, { timeZone }] = await Promise.all([params, getProfile()]);
  const date = todayLocal(timeZone);
  const routine = await getRoutinePlay(id, date);
  if (!routine) notFound();
  // Un nouveau jour repart de la progression enregistrée pour ce jour-là.
  return <RoutinePlayer key={date} routine={routine} date={date} />;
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
