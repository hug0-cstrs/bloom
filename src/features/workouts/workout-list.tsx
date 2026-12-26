"use client";

import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState } from "@/components/bloom/layout";
import { UndoNotice } from "@/components/bloom/undo-notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatLongFr, formatMonthFr, type LocalDate } from "@/lib/dates";
import { useRemoval } from "@/lib/use-removal";
import { deleteWorkout, saveWorkout } from "./actions";
import { exerciseDetail, KIND_LABELS, workoutDetail, type LastTime, type Workout } from "./logic";
import { WorkoutSheet } from "./workout-sheet";

/** Séances regroupées par mois, dans l'ordre reçu. */
function byMonth(workouts: Workout[]): [string, Workout[]][] {
  const months = new Map<string, Workout[]>();
  for (const workout of workouts) {
    const month = workout.date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), workout]);
  }
  return [...months];
}

export function WorkoutList({
  workouts,
  history,
  today,
  moreHref,
}: {
  workouts: Workout[];
  history: LastTime[];
  today: LocalDate;
  /** Pour montrer aussi de plus anciennes, s'il en reste. */
  moreHref: string | null;
}) {
  const [sheet, setSheet] = useState<{ workout: Workout | null; open: boolean }>({
    workout: null,
    open: false,
  });
  const { removed, pending, remove, undo } = useRemoval<Workout>({
    onRemove: ({ id }) => deleteWorkout({ id }),
    onRestore: saveWorkout,
  });
  const add = (
    <Button size="lg" onClick={() => setSheet({ workout: null, open: true })}>
      <PlusIcon aria-hidden="true" />
      Noter une séance
    </Button>
  );

  return (
    <>
      <UndoNotice
        text={removed && "Séance supprimée."}
        pending={pending}
        onUndo={removed ? undo : undefined}
      />
      {workouts.length === 0 ? (
        <BloomCard>
          <EmptyState
            title="Ta première séance t'attend"
            description="Dix minutes ou une heure : note ce que tu as fait, à ta façon."
            illustration="routine-sport"
            action={add}
          />
        </BloomCard>
      ) : (
        <div className="space-y-8">
          {add}
          {byMonth(workouts).map(([month, items]) => (
            <section key={month} aria-labelledby={`seances-${month}`}>
              <h2 id={`seances-${month}`} className="font-sans type-overline">
                {formatMonthFr(`${month}-01`)}
              </h2>
              <ul className="mt-3 grid items-start gap-3 lg:grid-cols-2">
                {items.map((workout) => (
                  <WorkoutCard
                    key={workout.id}
                    workout={workout}
                    onOpen={() => setSheet({ workout, open: true })}
                  />
                ))}
              </ul>
            </section>
          ))}
          {moreHref && (
            <Link
              href={moreHref}
              scroll={false}
              className={buttonVariants({ variant: "outline", className: "w-full bg-card" })}
            >
              Voir les plus anciennes
            </Link>
          )}
        </div>
      )}
      <WorkoutSheet
        {...sheet}
        onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
        today={today}
        history={history}
        onRemove={remove}
      />
    </>
  );
}

function WorkoutCard({ workout, onOpen }: { workout: Workout; onOpen: () => void }) {
  const detail = workoutDetail(workout);
  return (
    <li>
      <BloomCard className="relative transition-[scale] duration-200 ease-soft active:scale-98">
        <p className="text-sm text-muted-foreground first-letter:uppercase">
          {formatLongFr(workout.date)}
        </p>
        <h3 className="font-display text-xl/7">
          {/* Le bouton couvre toute la carte, le titre reste un titre. */}
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={onOpen}
            className="cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          >
            {KIND_LABELS[workout.kind]}
          </button>
        </h3>
        {detail && <p className="mt-1 text-sm">{detail}</p>}
        {workout.exercises.length > 0 && (
          <ul className="mt-3 space-y-1 border-t border-border/60 pt-3 text-sm">
            {workout.exercises.map((item, index) => (
              <li key={index} className="flex justify-between gap-4">
                <span className="min-w-0 wrap-anywhere">{item.exercise}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {exerciseDetail(item)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {workout.note && (
          <p className="mt-3 text-sm wrap-anywhere whitespace-pre-line text-muted-foreground">
            {workout.note}
          </p>
        )}
      </BloomCard>
    </li>
  );
}
