import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ScreenHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { listReminders } from "@/features/reminders/actions";
import { RemindersField, RemindersSkeleton } from "@/features/reminders/reminders-field";
import { HabitForm, type HabitFormInitial } from "./habit-form";
import { getHabitInput } from "./queries";

function EditorHeader({ title, subtitle }: { title: string; subtitle?: string }) {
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
      title={title}
      subtitle={subtitle}
    />
  );
}

export async function EditHabit({ params }: Pick<PageProps<"/suivi/habitudes/[id]">, "params">) {
  const { id } = await params;
  const habit = await getHabitInput(id);
  if (!habit) notFound();
  const { isWater } = habit;
  return (
    <>
      <EditorHeader
        title="Modifier l'habitude"
        subtitle={
          habit.archived
            ? "Archivée : elle n'apparaît plus dans ta journée, son historique est gardé."
            : isWater
              ? "Ton hydratation, celle que l'ajout rapide remplit."
              : habit.name
        }
      />
      {/* Next garde la page quittée : enregistrée ailleurs, l'habitude recrée son formulaire. */}
      <HabitForm key={JSON.stringify(habit)} initial={habit} />
      {!habit.archived && (
        <div className="mt-10">
          <Suspense fallback={<RemindersSkeleton />}>
            <RemindersField
              source={{ type: "habit", id }}
              load={listReminders({ type: "habit", id })}
              defaults={
                isWater
                  ? { kind: "interval", every: 120, start: "09:00", end: "19:00", days: habit.days }
                  : { kind: "recurring", time: "18:00", days: habit.days }
              }
            />
          </Suspense>
        </div>
      )}
    </>
  );
}

const BLANK: HabitFormInitial = {
  id: null,
  name: "",
  icon: "sprout",
  color: "lavender",
  target: 1,
  unit: "",
  days: [],
  sport: false,
};

export function NewHabit() {
  return (
    <>
      <EditorHeader title="Nouvelle habitude" subtitle="Un petit geste, chaque jour qui compte." />
      <HabitForm initial={BLANK} />
    </>
  );
}

export function HabitEditorSkeleton({ title }: { title: string }) {
  return (
    <>
      <EditorHeader title={title} />
      <SkeletonGroup className="space-y-7">
        <Skeleton className="h-16" />
        <Skeleton className="h-28 rounded-3xl" />
        <div className="flex flex-wrap gap-2">
          {["w-24", "w-28", "w-28", "w-20"].map((width, index) => (
            <Skeleton key={index} className={`h-11 rounded-full ${width}`} />
          ))}
        </div>
        <Skeleton className="h-16" />
        <Skeleton className="h-11" />
      </SkeletonGroup>
    </>
  );
}
