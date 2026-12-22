import { cn } from "cn";
import { ChevronRightIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { Illustration } from "@/components/bloom/illustration";
import { EmptyState, ScreenHeader, SectionHeader } from "@/components/bloom/layout";
import { ProgressRing } from "@/components/bloom/progress-ring";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MySpace } from "@/features/profile/my-space";
import { getProfile } from "@/features/profile/queries";
import { todayLocal } from "@/lib/dates";
import { MOMENT_ILLUSTRATIONS, routineDetail, templatesToDiscover, totalMinutes } from "./logic";
import { getRoutines, type RoutineSummary } from "./queries";
import { TEMPLATES } from "./templates";

const FOCUS =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

function RoutinesHeader({ overline }: { overline: ReactNode }) {
  return (
    <ScreenHeader
      overline={overline}
      title="Mes routines"
      subtitle="Tes rituels du quotidien"
      action={<MySpace />}
    />
  );
}

export async function RoutinesScreen() {
  const { timeZone } = await getProfile();
  const routines = await getRoutines(todayLocal(timeZone));
  const templates = templatesToDiscover(
    TEMPLATES,
    routines.map(({ name }) => name),
  );
  const count = routines.length;

  return (
    <>
      <RoutinesHeader overline={count > 0 && `${count} rituel${count > 1 ? "s" : ""}`} />
      {count > 0 ? (
        <ul className="grid grid-cols-2 gap-3">
          {routines.map((routine, index) => (
            <RoutineTile
              key={routine.id}
              routine={routine}
              // Seule sur sa ligne, la dernière prend toute la largeur.
              wide={count % 2 === 1 && index === count - 1}
              // Les premières cartes et la carte large sont visibles dès l'ouverture.
              priority={index < 4 || (count % 2 === 1 && index === count - 1)}
            />
          ))}
        </ul>
      ) : (
        <BloomCard>
          <EmptyState
            title="Ton premier rituel t'attend"
            description="Pars d'un modèle ci-dessous, ou crée le tien, étape par étape."
            illustration="routine-matin"
          />
        </BloomCard>
      )}

      {templates.length > 0 && (
        <section className="mt-10">
          <SectionHeader title="Modèles à découvrir" />
          <ul className="-mx-5 mt-4 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pt-1 pb-3 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0">
            {templates.map((template) => (
              <li key={template.slug} className="w-60 shrink-0 snap-start lg:w-auto">
                <Link
                  href={`/routines/nouvelle?modele=${template.slug}`}
                  className={cn("group block h-full rounded-3xl", FOCUS)}
                >
                  <BloomCard className="h-full">
                    <p className="type-overline text-muted-foreground">{template.mood}</p>
                    <h3 className="mt-2 font-display text-xl/7 wrap-break-word">{template.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {routineDetail(
                        template.steps.length,
                        totalMinutes(template.steps),
                        template.days,
                      )}
                    </p>
                    <p className="mt-4 flex items-center gap-1 text-sm font-semibold">
                      Découvrir
                      <ChevronRightIcon
                        aria-hidden="true"
                        className="size-4 transition-transform group-hover:translate-x-0.5"
                      />
                    </p>
                  </BloomCard>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link
        href="/routines/nouvelle"
        className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-8 w-full")}
      >
        <PlusIcon aria-hidden="true" />
        Créer une routine
      </Link>
    </>
  );
}

function RoutineTile({
  routine,
  wide,
  priority,
}: {
  routine: RoutineSummary;
  wide: boolean;
  priority: boolean;
}) {
  const { id, name, moment, days, steps, minutes, done } = routine;
  return (
    <li className={cn(wide && "col-span-2")}>
      <Link
        href={`/routines/${id}/lecture`}
        className={cn(
          "flex h-full flex-col overflow-hidden rounded-3xl border border-border/60 bg-card text-card-foreground shadow-soft",
          FOCUS,
        )}
      >
        <Illustration
          name={MOMENT_ILLUSTRATIONS[moment]}
          priority={priority}
          sizes={wide ? "(min-width: 480px) 440px, 100vw" : "(min-width: 480px) 220px, 50vw"}
          className={cn("object-cover", wide ? "aspect-5/2" : "aspect-4/3")}
        />
        <div className="flex flex-1 items-end gap-2 p-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl/7 wrap-break-word">{name}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {routineDetail(steps, minutes, days)}
            </p>
          </div>
          {done !== null && (
            <ProgressRing value={done} max={steps} label={`${name}, aujourd'hui`}>
              {done}/{steps}
            </ProgressRing>
          )}
        </div>
      </Link>
    </li>
  );
}

export function RoutinesSkeleton() {
  return (
    <>
      <RoutinesHeader overline={<Skeleton className="h-4 w-24" />} />
      <SkeletonGroup>
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((tile) => (
            <Skeleton key={tile} className="aspect-4/5 rounded-3xl" />
          ))}
        </div>
        <Skeleton className="mt-10 h-7 w-56" />
        <div className="mt-4 flex gap-3 overflow-hidden">
          <Skeleton className="h-40 w-60 shrink-0 rounded-3xl" />
          <Skeleton className="h-40 w-60 shrink-0 rounded-3xl" />
        </div>
      </SkeletonGroup>
    </>
  );
}
