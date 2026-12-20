"use client";

import { cn } from "cn";
import { ArrowDownIcon, ArrowUpIcon, GripVerticalIcon } from "lucide-react";
import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { CheckCircle } from "@/components/bloom/check-circle";
import { Button } from "@/components/ui/button";
import type { Task } from "@/features/tasks/schemas";
import { spring } from "@/lib/motion";
import { moveId, type PlanItem } from "./logic";
import { ACCENT, PlanTime } from "./plan-list";
import { SwipeRow } from "./swipe-row";

export type TimelineHandlers = {
  onOpen: (task: Task) => void;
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

/**
 * Trois façons de ranger : glisser la poignée, les flèches du clavier, ou toucher la poignée
 * puis Monter et Descendre. L'ordre est enregistré au relâcher.
 */
export function SortableList({
  items,
  withTime = false,
  onReorder,
  ...handlers
}: { items: PlanItem[]; withTime?: boolean } & TimelineHandlers) {
  const ids = items.map((item) => item.id);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const shown = (draft ?? ids).flatMap((id) => items.find((item) => item.id === id) ?? []);

  function drop() {
    setDraft(null);
    if (draft && draft.join() !== ids.join()) onReorder(draft);
  }

  function move(item: PlanItem, step: -1 | 1) {
    const next = moveId(ids, item.id, step);
    if (next === ids) return;
    onReorder(next);
    setMessage(`${item.title}, position ${next.indexOf(item.id) + 1} sur ${next.length}`);
  }

  return (
    <>
      <Reorder.Group
        as="ol"
        axis="y"
        values={shown.map((item) => item.id)}
        onReorder={setDraft}
        className="space-y-3"
      >
        <AnimatePresence initial={false}>
          {shown.map((item, index) => (
            <SortableRow
              key={item.id}
              item={item}
              index={index}
              count={shown.length}
              withTime={withTime}
              opened={opened === item.id}
              onOpenedChange={(open) => setOpened(open ? item.id : null)}
              onMove={(step) => move(item, step)}
              onDrop={drop}
            >
              <TimelineItem item={item} {...handlers} />
            </SortableRow>
          ))}
        </AnimatePresence>
      </Reorder.Group>
      <p aria-live="polite" className="sr-only">
        {message}
      </p>
    </>
  );
}

function SortableRow({
  item,
  index,
  count,
  withTime,
  opened,
  onOpenedChange,
  onMove,
  onDrop,
  children,
}: {
  item: PlanItem;
  index: number;
  count: number;
  withTime: boolean;
  opened: boolean;
  onOpenedChange: (opened: boolean) => void;
  onMove: (step: -1 | 1) => void;
  onDrop: () => void;
  children: ReactNode;
}) {
  const controls = useDragControls();
  const handle = useRef<HTMLButtonElement>(null);
  const dragged = useRef(false);
  const keepFocus = useRef(false);

  // Déplacer la ligne dans la page lui fait perdre le focus.
  useLayoutEffect(() => {
    if (keepFocus.current) handle.current?.focus();
    keepFocus.current = false;
  }, [index]);

  function onKeyDown(event: KeyboardEvent) {
    const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : null;
    if (!step) return;
    event.preventDefault();
    const inside = index + step >= 0 && index + step < count;
    keepFocus.current = inside;
    if (inside) onMove(step);
  }

  const canMove = count > 1;
  const open = opened && canMove;

  return (
    <Reorder.Item
      value={item.id}
      layout="position"
      dragListener={false}
      dragControls={controls}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDragEnd={onDrop}
      exit={{ opacity: 0 }}
      transition={spring.ui}
      className="relative flex gap-3"
    >
      {(withTime || canMove) && (
        <div className={cn("flex shrink-0 items-start pt-4", withTime ? "w-14" : "-ml-3 w-11")}>
          {withTime && <PlanTime time={null} />}
          {canMove && (
            <button
              ref={handle}
              type="button"
              aria-label={`Déplacer : ${item.title}`}
              aria-expanded={open}
              onPointerDown={(event) => {
                dragged.current = false;
                controls.start(event);
              }}
              onKeyDown={onKeyDown}
              onClick={() => {
                // Le relâcher d'un glissement n'ouvre pas les boutons.
                if (!dragged.current) onOpenedChange(!opened);
                dragged.current = false;
              }}
              className="flex size-11 cursor-grab touch-none items-center justify-center rounded-full text-muted-foreground active:cursor-grabbing"
            >
              <GripVerticalIcon className="size-5" />
            </button>
          )}
        </div>
      )}
      <div className="min-w-0 flex-1">
        {children}
        {open && (
          <div className="mt-2 flex gap-2">
            <Button variant="secondary" disabled={index === 0} onClick={() => onMove(-1)}>
              <ArrowUpIcon />
              Monter
            </Button>
            <Button variant="secondary" disabled={index === count - 1} onClick={() => onMove(1)}>
              <ArrowDownIcon />
              Descendre
            </Button>
          </div>
        )}
      </div>
    </Reorder.Item>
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
      <TimelineCard item={item} className="flex-1 py-4">
        <div className="min-w-0">
          <TimelineText item={item} />
        </div>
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
        <button
          type="button"
          onClick={() => onOpen(task)}
          className="min-w-0 flex-1 rounded-xl py-4 text-left"
        >
          <span className="sr-only">Modifier : </span>
          <TimelineText item={item} notes={task.notes} />
        </button>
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
