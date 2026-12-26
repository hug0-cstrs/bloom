import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { ScreenHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfile } from "@/features/profile/queries";
import { todayLocal } from "@/lib/dates";
import { getLastExercises, getWorkouts } from "./queries";
import { WorkoutList } from "./workout-list";

const STEP = 30;
/** L'API ne rend jamais plus de 1 000 lignes. */
const MOST = 990;

/** Nombre de séances demandé par l'adresse, par paliers. */
export function readCount(value: string | string[] | undefined): number {
  const count = Math.ceil(Number(value) / STEP) * STEP;
  return count >= STEP ? Math.min(count, MOST) : STEP;
}

function Header() {
  return (
    <ScreenHeader
      overline={
        <Link
          href="/suivi"
          className="-ml-3 inline-flex min-h-11 items-center gap-1 rounded-full pr-3 pl-2 hover:bg-muted"
        >
          <ChevronLeftIcon aria-hidden="true" className="size-5" />
          Mon suivi
        </Link>
      }
      title="Mes séances"
      subtitle="Chacune compte, même la plus courte"
    />
  );
}

export async function WorkoutsScreen({
  searchParams,
}: Pick<PageProps<"/suivi/seances">, "searchParams">) {
  const count = readCount((await searchParams).nombre);
  const [{ timeZone }, { workouts, more }, history] = await Promise.all([
    getProfile(),
    getWorkouts(count),
    getLastExercises(),
  ]);
  return (
    <>
      <Header />
      <WorkoutList
        workouts={workouts}
        history={history}
        today={todayLocal(timeZone)}
        moreHref={more && count < MOST ? `/suivi/seances?nombre=${count + STEP}` : null}
      />
    </>
  );
}

export function WorkoutsSkeleton() {
  return (
    <>
      <Header />
      <SkeletonGroup>
        <Skeleton className="h-12 w-48 rounded-full" />
        <div className="mt-8 grid gap-3 lg:grid-cols-2">
          {[0, 1, 2, 3].map((card) => (
            <Skeleton key={card} className="h-32 rounded-3xl" />
          ))}
        </div>
      </SkeletonGroup>
    </>
  );
}
