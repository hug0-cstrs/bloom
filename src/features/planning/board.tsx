"use client";

import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { startTransition, useOptimistic, useState, type ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { CheckCircle } from "@/components/bloom/check-circle";
import { MoonPhase } from "@/components/bloom/moon-phase";
import { Button, buttonVariants } from "@/components/ui/button";
import { toggleTask } from "@/features/tasks/actions";
import { removeTask } from "@/features/tasks/remove";
import type { Task } from "@/features/tasks/schemas";
import { useTaskSheet } from "@/features/tasks/task-sheet";
import type { LocalDate } from "@/lib/dates";
import { spring } from "@/lib/motion";
import { reportFailure, succeeds } from "@/lib/notify";
import { applyPatch, type Patch, type PlanDay, type PlanItem } from "./logic";
import { ACCENT, PlanList, PlanTime } from "./plan-list";
import { SwipeRow } from "./swipe-row";
import { planningUrl, type PlanningView } from "./url";

type Handlers = {
  onOpen: (task: Task) => void;
  onToggle: (task: Task, done: boolean) => void;
  onRemove: (task: Task) => void;
};

/**
 * La semaine est déjà là en entier : changer de jour ou de vue ne demande rien au serveur.
 * L'adresse suit, pour qu'un rechargement revienne au même endroit.
 */
export function PlanningBoard({
  days,
  unscheduled,
  today,
  selected,
  view: initialView,
  previous,
  next,
}: {
  days: PlanDay[];
  unscheduled: PlanItem[];
  today: LocalDate;
  selected: LocalDate;
  view: PlanningView;
  /** Même jour, une semaine avant et après. */
  previous: LocalDate;
  next: LocalDate;
}) {
  const [date, setDate] = useState(selected);
  const [view, setView] = useState(initialView);
  const [patch, setPatch] = useOptimistic({}, (current: Patch, change: Patch) => ({
    ...current,
    ...change,
  }));
  const { openSheet, sheet } = useTaskSheet({ dueDate: date, isPriority: false });

  const day = days.find((candidate) => candidate.date === date) ?? days[0]!;
  const loose = applyPatch(unscheduled, patch);

  function show(nextDate: LocalDate, nextView: PlanningView) {
    setDate(nextDate);
    setView(nextView);
    window.history.replaceState(null, "", planningUrl(nextDate, nextView));
  }

  const handlers: Handlers = {
    onOpen: openSheet,
    onToggle(task, done) {
      startTransition(async () => {
        setPatch({ [task.id]: done ? "done" : "todo" });
        await succeeds(toggleTask({ id: task.id, done }));
      });
    },
    onRemove(task) {
      startTransition(async () => {
        setPatch({ [task.id]: "gone" });
        const result = await removeTask(task.id);
        if (!result?.ok) reportFailure(result);
      });
    },
  };

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="-ml-2 flex">
          <WeekLink href={planningUrl(previous, view)} label="Semaine précédente">
            <ChevronLeftIcon />
          </WeekLink>
          <WeekLink href={planningUrl(next, view)} label="Semaine suivante">
            <ChevronRightIcon />
          </WeekLink>
        </div>
        <ViewSwitch view={view} onChange={(nextView) => show(date, nextView)} />
      </div>

      <ul className="mt-2 grid grid-cols-7 gap-1" aria-label="Jours de la semaine">
        {days.map((candidate) => (
          <li key={candidate.date}>
            <DayButton
              day={candidate}
              isToday={candidate.date === today}
              selected={view === "jour" && candidate.date === day.date}
              onSelect={() => show(candidate.date, "jour")}
            />
          </li>
        ))}
      </ul>
      {!days.some((candidate) => candidate.date === today) && (
        <div className="mt-2 text-center">
          <Link href={planningUrl(today, view)} className={buttonVariants({ variant: "ghost" })}>
            Revenir à aujourd&apos;hui
          </Link>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        {view === "jour" ? (
          <DaySection
            day={day}
            items={applyPatch(day.items, patch)}
            onAdd={() => openSheet({ dueDate: day.date, isPriority: false })}
            {...handlers}
          />
        ) : (
          <section aria-label="Semaine" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {days.map((candidate) => (
              <WeekDayCard
                key={candidate.date}
                day={candidate}
                items={applyPatch(candidate.items, patch)}
                onSelect={() => show(candidate.date, "jour")}
                onOpen={openSheet}
              />
            ))}
          </section>
        )}
        <section aria-labelledby="unscheduled">
          <div className="flex items-center justify-between gap-4">
            <h2 id="unscheduled" className="type-section">
              À planifier
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ajouter une tâche sans date"
              onClick={() => openSheet({ dueDate: null, isPriority: false })}
            >
              <PlusIcon />
            </Button>
          </div>
          {loose.length === 0 ? (
            <p className="text-muted-foreground">
              Rien en attente. Note ici ce qui n&apos;a pas encore de date.
            </p>
          ) : (
            <TimelineList items={loose} withTime={false} {...handlers} />
          )}
        </section>
      </div>
      {sheet}
    </>
  );
}

function WeekLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-label={label}
      className={buttonVariants({ variant: "ghost", size: "icon" })}
    >
      {children}
    </Link>
  );
}

const VIEWS: [PlanningView, string][] = [
  ["jour", "Jour"],
  ["semaine", "Semaine"],
];

function ViewSwitch({
  view,
  onChange,
}: {
  view: PlanningView;
  onChange: (view: PlanningView) => void;
}) {
  return (
    <div role="group" aria-label="Affichage" className="flex rounded-full bg-glass p-1 shadow-soft">
      {VIEWS.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          onClick={() => onChange(id)}
          className="relative h-11 rounded-full px-5 text-sm font-semibold text-muted-foreground transition-colors aria-pressed:text-foreground"
        >
          {view === id && (
            <motion.span
              layoutId="planning-view"
              transition={spring.ui}
              className="absolute inset-0 rounded-full bg-card shadow-soft"
            />
          )}
          <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  );
}

function DayButton({
  day,
  isToday,
  selected,
  onSelect,
}: {
  day: PlanDay;
  isToday: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-current={isToday ? "date" : undefined}
      onClick={onSelect}
      className="relative flex w-full flex-col items-center gap-1.5 rounded-full py-3"
    >
      {selected && (
        <motion.span
          layoutId="planning-day"
          transition={spring.ui}
          className="absolute inset-0 rounded-3xl bg-card shadow-soft"
        />
      )}
      <span className="sr-only">{`${day.label}, ${day.moon.name}`}</span>
      <span aria-hidden="true" className="relative text-xs font-semibold capitalize">
        {day.weekday}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "relative flex size-8 items-center justify-center rounded-full font-semibold tabular-nums",
          isToday && "bg-gold text-gold-foreground",
        )}
      >
        {day.day}
      </span>
      <MoonPhase
        illumination={day.moon.illumination}
        waxing={day.moon.waxing}
        className="relative size-4"
      />
    </button>
  );
}

function DaySection({
  day,
  items,
  onAdd,
  ...handlers
}: { day: PlanDay; items: PlanItem[]; onAdd: () => void } & Handlers) {
  return (
    <section aria-labelledby="plan-day">
      <div className="flex items-end justify-between gap-4">
        <h2 id="plan-day" className="type-section first-letter:uppercase">
          {day.label}
        </h2>
        {items.length > 0 && (
          <p className="shrink-0 text-sm/7 text-muted-foreground">
            {items.length} {items.length > 1 ? "moments" : "moment"}
          </p>
        )}
      </div>
      {items.length === 0 ? (
        <p className="mt-1 text-muted-foreground">Journée libre comme l’air.</p>
      ) : (
        <TimelineList key={day.date} items={items} withTime {...handlers} />
      )}
      <Button variant="secondary" onClick={onAdd} className="mt-4">
        <PlusIcon />
        Ajouter une tâche
      </Button>
    </section>
  );
}

function TimelineList({
  items,
  withTime,
  onOpen,
  onToggle,
  onRemove,
}: { items: PlanItem[]; withTime: boolean } & Handlers) {
  return (
    <ol className="mt-4 space-y-3">
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const { task } = item;
          return (
            <motion.li
              key={item.id}
              layout="position"
              exit={{ opacity: 0 }}
              transition={spring.ui}
              className="relative flex gap-3"
            >
              {withTime && <PlanTime time={item.time} className="w-14 pt-5" />}
              {task ? (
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
              ) : (
                <TimelineCard item={item} className="flex-1 py-4">
                  <div className="min-w-0">
                    <TimelineText item={item} />
                  </div>
                </TimelineCard>
              )}
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ol>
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

function WeekDayCard({
  day,
  items,
  onSelect,
  onOpen,
}: {
  day: PlanDay;
  items: PlanItem[];
  onSelect: () => void;
  onOpen: (task: Task) => void;
}) {
  return (
    <BloomCard>
      <h2 className="type-section">
        <button
          type="button"
          onClick={onSelect}
          className="flex min-h-11 w-full items-center justify-between gap-4 rounded-xl text-left"
        >
          <span className="first-letter:uppercase">{day.label}</span>
          <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </h2>
      {items.length === 0 ? (
        <p className="text-muted-foreground">Journée libre comme l’air.</p>
      ) : (
        <PlanList items={items} onOpen={onOpen} />
      )}
    </BloomCard>
  );
}
