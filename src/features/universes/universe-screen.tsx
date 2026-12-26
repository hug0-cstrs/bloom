import { cn } from "cn";
import { CheckIcon, ChevronLeftIcon, PlayIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState } from "@/components/bloom/layout";
import { ProgressRing } from "@/components/bloom/progress-ring";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { HabitRow } from "@/features/habits/habit-row";
import type { HabitColor } from "@/features/habits/icons";
import { getActiveHabits } from "@/features/habits/queries";
import { getInspirations } from "@/features/inspiration/queries";
import { UniverseInspirations } from "@/features/inspiration/universe-inspirations";
import { getProfile } from "@/features/profile/queries";
import { routineDetail } from "@/features/routines/logic";
import { getRoutines, type RoutineSummary } from "@/features/routines/queries";
import { todayLocal } from "@/lib/dates";
import { ComposeUniverse } from "./compose-universe";
import { EditUniverse } from "./edit-universe";
import { ACCENTS, universeDetail } from "./look";
import { getUniverse } from "./queries";
import { UniversePicture } from "./universe-picture";

const FOCUS =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

export async function UniverseScreen({ params }: Pick<PageProps<"/univers/[id]">, "params">) {
  const [{ id }, { timeZone }] = await Promise.all([params, getProfile()]);
  const today = todayLocal(timeZone);
  const [world, allRoutines, allHabits, { inspirations: wall, universes }] = await Promise.all([
    getUniverse(id),
    getRoutines(today),
    getActiveHabits(today),
    getInspirations(),
  ]);
  if (!world) notFound();

  const { universe } = world;
  const routines = allRoutines.filter((routine) => world.routineIds.includes(routine.id));
  const habits = allHabits.filter((habit) => world.habitIds.includes(habit.id));
  const planned = habits.filter((habit) => habit.planned);
  const resting = habits.filter((habit) => !habit.planned);
  const inspirations = wall.filter((item) => item.universes.includes(universe.id));
  const uncomposed = routines.length === 0 && habits.length === 0;

  return (
    <>
      <header className="relative lg:grid lg:grid-cols-[1fr_26rem] lg:items-center lg:gap-10 lg:pt-10 lg:pb-8">
        {/* Sur téléphone, l'aquarelle monte sous la barre d'état et se fond dans la page. */}
        <div className="-mx-5 max-lg:mask-b-from-45% max-lg:mask-b-to-100% min-[481px]:max-lg:mask-x-from-85% min-[481px]:max-lg:mask-x-to-100% lg:order-last lg:mx-0">
          <UniversePicture
            cover={universe.cover}
            illustration={universe.illustration}
            priority
            className="aspect-4/3 w-full object-cover lg:rounded-3xl lg:shadow-soft"
          />
        </div>
        <div className="min-w-0">
          <div className="absolute inset-x-0 top-0 flex items-center justify-between pt-safe-6 lg:static lg:pt-0">
            <Link
              href="/univers"
              className={cn(
                "inline-flex min-h-11 items-center gap-1 rounded-full bg-glass pr-4 pl-2.5 text-sm font-semibold shadow-soft backdrop-blur-xl",
                FOCUS,
              )}
            >
              <ChevronLeftIcon aria-hidden="true" className="size-5" />
              Mes univers
            </Link>
            <EditUniverse universe={universe} />
          </div>
          <div className="relative -mt-10 pb-8 lg:mt-6 lg:pb-0">
            <h1 className="type-title wrap-anywhere">{universe.name}</h1>
            {universe.tagline && (
              <p className="mt-1 wrap-anywhere text-muted-foreground">{universe.tagline}</p>
            )}
            <p
              className={cn(
                "mt-4 inline-block rounded-full px-3 py-1 text-sm font-medium",
                ACCENTS[universe.accent],
              )}
            >
              {universeDetail(routines.length, habits.length, inspirations.length)}
            </p>
          </div>
        </div>
      </header>

      <div className="space-y-6">
        {uncomposed && inspirations.length === 0 && (
          <BloomCard>
            <EmptyState
              title="Cet univers n'attend que toi"
              description="Choisis ce qui lui ressemble : une routine, une habitude, une image."
            />
          </BloomCard>
        )}
        {routines.length > 0 && (
          <section aria-labelledby="univers-routines">
            <h2 id="univers-routines" className="font-sans type-overline">
              Mes routines
            </h2>
            <ul className="mt-3 grid gap-3 lg:grid-cols-2">
              {routines.map((routine) => (
                <RoutineLink key={routine.id} routine={routine} accent={universe.accent} />
              ))}
            </ul>
          </section>
        )}
        {habits.length > 0 && (
          <div>
            {planned.length > 0 ? (
              <HabitRow key={today} title="Mes habitudes" date={today} habits={planned} />
            ) : (
              <h2 className="mt-2 mb-3 font-sans type-overline">Mes habitudes</h2>
            )}
            {resting.length > 0 && (
              <p className="text-sm wrap-anywhere text-muted-foreground">
                Au repos aujourd&apos;hui : {resting.map(({ name }) => name).join(", ")}.
              </p>
            )}
          </div>
        )}
        <UniverseInspirations
          key="inspirations"
          universe={universe.id}
          inspirations={inspirations}
          universes={universes}
        />
        {/* Toujours à la même place : la feuille se referme en douceur quand l'univers se remplit. */}
        <ComposeUniverse
          key="compose"
          id={universe.id}
          primary={uncomposed}
          routines={allRoutines.map(({ id, name }) => ({
            id,
            name,
            chosen: world.routineIds.includes(id),
          }))}
          habits={allHabits.map(({ id, name }) => ({
            id,
            name,
            chosen: world.habitIds.includes(id),
          }))}
        />
      </div>
    </>
  );
}

/** Une ligne sans image : l'aquarelle de l'univers est souvent déjà celle de la routine. */
function RoutineLink({ routine, accent }: { routine: RoutineSummary; accent: HabitColor }) {
  const { id, name, days, steps, minutes, done } = routine;
  const Icon = done !== null && done >= steps ? CheckIcon : PlayIcon;
  return (
    <li>
      <Link
        href={`/routines/${id}/lecture`}
        className={cn(
          "flex h-full items-center gap-4 rounded-3xl border border-border/60 bg-card p-4 text-card-foreground shadow-soft transition-[scale] duration-200 ease-soft active:scale-98",
          FOCUS,
        )}
      >
        <span
          aria-hidden="true"
          className={cn("grid size-11 shrink-0 place-items-center rounded-full", ACCENTS[accent])}
        >
          <Icon strokeWidth={1.5} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl/7 wrap-anywhere">{name}</h3>
          <p className="text-sm text-muted-foreground">{routineDetail(steps, minutes, days)}</p>
        </div>
        {done !== null && (
          <ProgressRing value={done} max={steps} label={`${name}, aujourd'hui`}>
            {done}/{steps}
          </ProgressRing>
        )}
      </Link>
    </li>
  );
}

export function UniverseSkeleton() {
  return (
    <SkeletonGroup className="pt-safe-6">
      <Skeleton className="h-11 w-36 rounded-full" />
      <Skeleton className="mt-44 h-9 w-48 lg:mt-6" />
      <Skeleton className="mt-3 h-5 w-64" />
      <Skeleton className="mt-4 h-7 w-40 rounded-full" />
      <div className="mt-10 grid gap-3 lg:grid-cols-2">
        <Skeleton className="h-20 rounded-3xl" />
        <Skeleton className="h-20 rounded-3xl" />
      </div>
    </SkeletonGroup>
  );
}
