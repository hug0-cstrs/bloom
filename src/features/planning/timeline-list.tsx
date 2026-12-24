"use client";

import { cn } from "cn";
import { ChevronRightIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { CheckCircle } from "@/components/bloom/check-circle";
import { SortableList as BloomSortableList } from "@/components/bloom/sortable-list";
import type { Task } from "@/features/tasks/schemas";
import { spring } from "@/lib/motion";
import type { PlanItem } from "./logic";
import { ACCENT, PlanAction, PlanTime, type OpenItem } from "./plan-list";
import { SwipeRow } from "./swipe-row";

const ACTION = "min-w-0 flex-1 rounded-xl py-4 text-left";

export type TimelineHandlers = {
  onOpen: OpenItem;
  onToggle: (task: Task, done: boolean) => void;
  onRemove: (task: Task) => void;
  onReorder: (ids: string[]) => void;
};

/** Ce qui a une heure suit l'heure ; le reste se range à la main. */
export function TimelineList({
  items,
  onReorder,
  ...handlers
}: { items: PlanItem[] } & TimelineHandlers) {
  const timed = items.filter((item) => item.time !== null);
  const untimed = items.filter((item) => item.time === null);

  return (
    <div className="mt-4 space-y-3">
      {timed.length > 0 && (
        <ol className="space-y-3">
          <AnimatePresence initial={false}>
            {timed.map((item) => (
              <motion.li
                key={item.id}
                layout="position"
                exit={{ opacity: 0 }}
                transition={spring.ui}
                className="relative flex gap-3"
              >
                <PlanTime time={item.time} className="w-14 pt-5" />
                <TimelineItem item={item} {...handlers} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      )}
      {untimed.length > 0 && (
        <SortableList items={untimed} onReorder={onReorder} {...handlers} withTime />
      )}
    </div>
  );
}

/** Les tâches sans heure, rangées à la main. */
export function SortableList({
  items,
  withTime = false,
  onReorder,
  ...handlers
}: { items: PlanItem[]; withTime?: boolean } & TimelineHandlers) {
  return (
    <BloomSortableList
      items={items}
      label={(item) => item.title}
      onReorder={onReorder}
      lead={withTime ? <PlanTime time={null} /> : undefined}
    >
      {(item) => <TimelineItem item={item} {...handlers} />}
    </BloomSortableList>
  );
}

function TimelineItem({
  item,
  onOpen,
  onToggle,
  onRemove,
}: { item: PlanItem } & Omit<TimelineHandlers, "onReorder">) {
  const { task } = item;
  if (!task) {
    return (
      <TimelineCard item={item} className="flex-1">
        <PlanAction item={item} onOpen={onOpen} className={ACTION}>
          <TimelineText item={item} />
        </PlanAction>
        <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </TimelineCard>
    );
  }
  return (
    <SwipeRow
      done={item.done}
      onToggle={() => onToggle(task, !item.done)}
      onRemove={() => onRemove(task)}
      className="flex-1"
    >
      <TimelineCard item={item}>
        <PlanAction item={item} onOpen={onOpen} className={ACTION}>
          <TimelineText item={item} notes={task.notes} />
        </PlanAction>
        <CheckCircle
          aria-label={item.title}
          checked={item.done}
          onCheckedChange={(done) => onToggle(task, done)}
        />
      </TimelineCard>
    </SwipeRow>
  );
}

function TimelineCard({
  item,
  className,
  children,
}: {
  item: PlanItem;
  className?: string;
  children: ReactNode;
}) {
  return (
    <BloomCard
      className={cn(
        "flex min-w-0 items-center gap-4 border-l-4 py-0",
        ACCENT[item.kind],
        className,
      )}
    >
      {children}
    </BloomCard>
  );
}

function TimelineText({ item, notes }: { item: PlanItem; notes?: string | null }) {
  return (
    <>
      <span className="block type-overline text-muted-foreground">{item.detail}</span>
      <span
        className={cn(
          "mt-1 block font-display text-lg/6 wrap-break-word",
          item.done && "text-muted-foreground line-through",
        )}
      >
        {item.title}
      </span>
      {notes && <span className="mt-1 line-clamp-2 text-sm text-muted-foreground">{notes}</span>}
      {item.done && <span className="sr-only">, accomplie</span>}
    </>
  );
}
