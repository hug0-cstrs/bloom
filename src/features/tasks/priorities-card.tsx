"use client";

import { cn } from "cn";
import { motion } from "motion/react";
import Link from "next/link";
import { startTransition, useOptimistic } from "react";
import { BloomCard } from "@/components/bloom/card";
import { CheckCircle } from "@/components/bloom/check-circle";
import { SectionHeader } from "@/components/bloom/layout";
import { buttonVariants } from "@/components/ui/button";
import { spring } from "@/lib/motion";
import { succeeds } from "@/lib/notify";
import { toggleTask } from "./actions";
import type { Priority } from "./queries";

/** Laisse le temps de voir la coche et ses pétales avant de ranger la ligne. */
const TIDY_UP = { layout: { ...spring.ui, delay: 0.45 } };

export function PrioritiesCard({ tasks }: { tasks: Priority[] }) {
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
        <Link
          href="/planning"
          className={cn(buttonVariants({ variant: "secondary" }), "mt-4 max-w-full")}
        >
          Choisir une priorité
        </Link>
      </BloomCard>
    );
  }

  const done = shown.filter((task) => task.done).length;
  const rows = shown.toSorted((a, b) => Number(a.done) - Number(b.done));

  return (
    <BloomCard>
      <SectionHeader
        title={shown.length === 3 ? "Mes 3 priorités" : "Mes priorités"}
        detail={`${done}/${shown.length} ${done > 1 ? "accomplies" : "accomplie"}`}
      />
      <ul className="mt-2">
        {rows.map((task) => (
          <motion.li key={task.id} layout="position" transition={TIDY_UP}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
              <CheckCircle checked={task.done} onCheckedChange={(next) => toggle(task.id, next)} />
              <span
                className={cn(
                  "min-w-0 flex-1 wrap-break-word transition-colors",
                  task.done && "text-muted-foreground line-through",
                )}
              >
                {task.title}
              </span>
              {task.time && (
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {task.time}
                </span>
              )}
            </label>
          </motion.li>
        ))}
      </ul>
    </BloomCard>
  );
}
