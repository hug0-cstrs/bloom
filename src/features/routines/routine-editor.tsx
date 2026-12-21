import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ScreenHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { listReminders } from "@/features/reminders/actions";
import { RemindersField, RemindersSkeleton } from "@/features/reminders/reminders-field";
import { getRoutineInput } from "./queries";
import { RoutineForm } from "./routine-form";
import type { RoutineInput } from "./schemas";
import { findTemplate } from "./templates";

function EditorHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <ScreenHeader
      overline={
        <Link
          href="/routines"
          className="-ml-3 inline-flex min-h-11 items-center gap-1 rounded-full pr-3 pl-2 hover:bg-muted"
        >
          <ChevronLeftIcon aria-hidden="true" className="size-5" />
          Mes routines
        </Link>
      }
      title={title}
      subtitle={subtitle}
    />
  );
}

export async function EditRoutine({ params }: Pick<PageProps<"/routines/[id]">, "params">) {
  const { id } = await params;
  const routine = await getRoutineInput(id);
  if (!routine) notFound();
  return (
    <>
      <EditorHeader title="Modifier la routine" subtitle={routine.name} />
      {/* Next garde la page quittée : enregistrée ailleurs, la routine recrée son formulaire. */}
      <RoutineForm key={JSON.stringify(routine)} initial={routine} />
      <div className="mt-10">
        <Suspense fallback={<RemindersSkeleton />}>
          <RemindersField
            source={{ type: "routine", id }}
            load={listReminders({ type: "routine", id })}
            defaults={{
              kind: "recurring",
              time: routine.scheduledTime?.slice(0, 5) ?? "08:00",
              days: routine.days,
            }}
          />
        </Suspense>
      </div>
    </>
  );
}

export async function NewRoutine({
  searchParams,
}: Pick<PageProps<"/routines/nouvelle">, "searchParams">) {
  const template = findTemplate((await searchParams).modele);
  const initial: RoutineInput = template
    ? {
        id: null,
        name: template.name,
        moment: template.moment,
        scheduledTime: null,
        days: template.days,
        steps: template.steps,
      }
    : { id: null, name: "", moment: "autre", scheduledTime: null, days: [], steps: [] };
  return (
    <>
      <EditorHeader
        title="Nouvelle routine"
        subtitle={
          template
            ? `D'après le modèle « ${template.name} ». Ajuste-le à ta façon.`
            : "Une étape après l'autre, à ton rythme."
        }
      />
      <RoutineForm key={template?.slug ?? "vide"} initial={initial} />
    </>
  );
}

export function EditorSkeleton({ title }: { title: string }) {
  return (
    <>
      <EditorHeader title={title} />
      <SkeletonGroup className="space-y-7">
        <Skeleton className="h-16" />
        <div className="flex flex-wrap gap-2">
          {["w-24", "w-20", "w-20", "w-28", "w-32", "w-20"].map((width, index) => (
            <Skeleton key={index} className={`h-11 rounded-full ${width}`} />
          ))}
        </div>
        <Skeleton className="h-11" />
        {[0, 1, 2].map((step) => (
          <Skeleton key={step} className="h-36 rounded-3xl" />
        ))}
      </SkeletonGroup>
    </>
  );
}
