"use client";

import { cn } from "cn";
import { BloomCard } from "@/components/bloom/card";
import { SectionHeader } from "@/components/bloom/layout";
import { useTaskSheet } from "@/features/tasks/task-sheet";
import { formatTimeFr } from "@/lib/format-time";
import type { PlanItem } from "./logic";

const ITEM =
  "relative block min-w-0 flex-1 rounded-2xl border border-l-4 border-border/60 bg-background/40 px-3 py-2.5 text-left";

export function DayPlanCard({ items }: { items: PlanItem[] }) {
  const { openSheet, sheet } = useTaskSheet({ dueDate: null, isPriority: false });

  return (
    <BloomCard>
      <SectionHeader title="Planning du jour" href="/planning" />
      {items.length === 0 ? (
        <p className="mt-1 text-muted-foreground">Journée libre comme l’air.</p>
      ) : (
        <ol className="mt-4 space-y-3">
          {items.map((item) => {
            const { task } = item;
            return (
              <li key={item.id} className="flex gap-3">
                <span className="w-14 shrink-0 pt-3 text-sm text-muted-foreground tabular-nums">
                  {item.time ? (
                    formatTimeFr(item.time)
                  ) : (
                    <span className="sr-only">Sans horaire</span>
                  )}
                </span>
                {task ? (
                  <button
                    type="button"
                    onClick={() => openSheet(task)}
                    className={cn(ITEM, "border-l-gold transition-colors hover:bg-muted/60")}
                  >
                    <span className="sr-only">Modifier : </span>
                    <PlanText item={item} />
                  </button>
                ) : (
                  <div className={cn(ITEM, "border-l-orchid")}>
                    <PlanText item={item} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {sheet}
    </BloomCard>
  );
}

function PlanText({ item }: { item: PlanItem }) {
  return (
    <>
      <span
        className={cn(
          "block text-sm font-semibold wrap-break-word",
          item.done && "text-muted-foreground line-through",
        )}
      >
        {item.title}
      </span>
      <span className="block text-xs text-muted-foreground">
        {item.detail}
        {item.done && <span className="sr-only">, accomplie</span>}
      </span>
    </>
  );
}
