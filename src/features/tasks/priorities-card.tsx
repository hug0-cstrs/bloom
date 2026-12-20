"use client";

import { cn } from "cn";
import { PlusIcon } from "lucide-react";
import { motion } from "motion/react";
import { startTransition, useOptimistic } from "react";
import { BloomCard } from "@/components/bloom/card";
import { CheckCircle } from "@/components/bloom/check-circle";
import { SectionHeader } from "@/components/bloom/layout";
import { Button } from "@/components/ui/button";
import { formatTimeFr } from "@/lib/format-time";
import type { LocalDate } from "@/lib/dates";
import { spring } from "@/lib/motion";
import { succeeds } from "@/lib/notify";
import { toggleTask } from "./actions";
import { MAX_PRIORITIES } from "./logic";
import type { Task } from "./schemas";
import { useTaskSheet } from "./task-sheet";

/** Laisse le temps de voir la coche et ses pétales avant de ranger la ligne. */
const TIDY_UP = { layout: { ...spring.ui, delay: 0.45 } };

export function PrioritiesCard({ date, tasks }: { date: LocalDate; tasks: Task[] }) {
  const fresh = { dueDate: date, isPriority: true };
  const { openSheet, sheet } = useTaskSheet(fresh);
  const [shown, setShown] = useOptimistic(
    tasks,
    (current, { id, done }: { id: string; done: boolean }) =>
      current.map((task) => (task.id === id ? { ...task, done } : task)),
  );

  function toggle(id: string, done: boolean) {
    startTransition(async () => {
      setShown({ id, done });
      await succeeds(toggleTask({ id, done }));
    });
  }

  if (shown.length === 0) {
    return (
      <BloomCard>
        <SectionHeader title="Mes priorités" />
        <p className="mt-1 text-muted-foreground">
          Aucune priorité pour aujourd’hui. Et si tu en choisissais une{"\u202F"}?
        </p>
        <Button variant="secondary" onClick={() => openSheet(fresh)} className="mt-4 max-w-full">
          Choisir une priorité
        </Button>
        {sheet}
      </BloomCard>
    );
  }

  const done = shown.filter((task) => task.done).length;
  const rows = shown.toSorted((a, b) => Number(a.done) - Number(b.done));

  return (
    <BloomCard>
      <SectionHeader
        title={shown.length === MAX_PRIORITIES ? "Mes 3 priorités" : "Mes priorités"}
        detail={`${done}/${shown.length} ${done > 1 ? "accomplies" : "accomplie"}`}
      />
      <ul className="mt-2">
        {rows.map((task) => (
          <motion.li key={task.id} layout="position" transition={TIDY_UP}>
            <div className="flex min-h-12 items-center gap-3">
              <CheckCircle
                aria-label={task.title}
                checked={task.done}
                onCheckedChange={(next) => toggle(task.id, next)}
              />
              <button
                type="button"
                onClick={() => openSheet(task)}
                className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl py-2 text-left"
              >
                <span className="sr-only">Modifier : </span>
                <span
                  className={cn(
                    "min-w-0 flex-1 wrap-break-word transition-colors",
                    task.done && "text-muted-foreground line-through",
                  )}
                >
                  {task.title}
                </span>
                {task.dueTime && (
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {formatTimeFr(task.dueTime)}
                  </span>
                )}
              </button>
            </div>
          </motion.li>
        ))}
      </ul>
      {shown.length < MAX_PRIORITIES && (
        <Button variant="ghost" onClick={() => openSheet(fresh)} className="mt-1 -ml-5">
          <PlusIcon />
          Ajouter une priorité
        </Button>
      )}
      {sheet}
    </BloomCard>
  );
}
