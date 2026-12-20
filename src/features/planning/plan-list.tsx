"use client";

import { cn } from "cn";
import { formatTimeFr } from "@/lib/format-time";
import type { Task } from "@/features/tasks/schemas";
import type { PlanItem, PlanKind } from "./logic";

export const ACCENT: Record<PlanKind, string> = {
  task: "border-l-gold",
  routine: "border-l-orchid",
  reminder: "border-l-accent",
};

const ITEM =
  "relative block min-w-0 flex-1 rounded-2xl border border-l-4 border-border/60 bg-background/40 px-3 py-2.5 text-left";

/** Déroulé compact d'une journée : accueil sur ordinateur et vue Semaine. */
export function PlanList({ items, onOpen }: { items: PlanItem[]; onOpen: (task: Task) => void }) {
  return (
    <ol className="mt-4 space-y-3">
      {items.map((item) => {
        const { task } = item;
        return (
          <li key={item.id} className="flex gap-3">
            <PlanTime time={item.time} className="w-14 pt-3" />
            {task ? (
              <button
                type="button"
                onClick={() => onOpen(task)}
                className={cn(ITEM, ACCENT.task, "transition-colors hover:bg-muted/60")}
              >
                <span className="sr-only">Modifier : </span>
                <PlanText item={item} />
              </button>
            ) : (
              <div className={cn(ITEM, ACCENT[item.kind])}>
                <PlanText item={item} />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function PlanTime({ time, className }: { time: string | null; className?: string }) {
  return (
    <span className={cn("shrink-0 text-sm text-muted-foreground tabular-nums", className)}>
      {time ? formatTimeFr(time) : <span className="sr-only">Sans horaire</span>}
    </span>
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
