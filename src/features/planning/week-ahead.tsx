"use client";

import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Task } from "@/features/tasks/schemas";
import { useTaskSheet } from "@/features/tasks/task-sheet";
import type { LocalDate } from "@/lib/dates";

type AheadDay = {
  date: LocalDate;
  /** « lundi 28 décembre » */
  label: string;
  /** « lun » */
  weekday: string;
  day: number;
  tasks: Task[];
};

/** Au-delà, la semaine ne se lirait plus d'un coup d'œil. */
const SHOWN_PER_DAY = 3;
const SHOWN_LOOSE = 5;

const rest = (count: number) => `et ${count} autre${count > 1 ? "s" : ""}`;

/** Toucher un jour y ajoute une tâche ; toucher une tâche sans date lui en donne une. */
export function WeekAhead({ days, loose }: { days: AheadDay[]; loose: Task[] }) {
  const { openSheet, sheet } = useTaskSheet({ dueDate: null, isPriority: false });
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-border">
        {days.map(({ date, label, weekday, day, tasks }) => (
          <li key={date} className="flex items-center gap-3 py-1">
            <p className="w-9 shrink-0 text-center leading-tight">
              <span className="sr-only">{label}</span>
              <span aria-hidden="true" className="block text-xs text-muted-foreground capitalize">
                {weekday}
              </span>
              <span aria-hidden="true" className="block font-display text-lg">
                {day}
              </span>
            </p>
            <div className="min-w-0 flex-1 text-sm">
              {tasks.length === 0 ? (
                <p className="text-muted-foreground">Rien de prévu</p>
              ) : (
                <ul>
                  {tasks.slice(0, SHOWN_PER_DAY).map((task) => (
                    <li key={task.id} className="truncate">
                      {task.title}
                    </li>
                  ))}
                  {tasks.length > SHOWN_PER_DAY && (
                    <li className="text-muted-foreground">{rest(tasks.length - SHOWN_PER_DAY)}</li>
                  )}
                </ul>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Ajouter une tâche, ${label}`}
              onClick={() => openSheet({ dueDate: date, isPriority: false })}
            >
              <PlusIcon />
            </Button>
          </li>
        ))}
      </ul>
      {loose.length > 0 && (
        <section aria-labelledby="semaine-sans-date" className="space-y-2">
          <h3 id="semaine-sans-date" className="font-sans type-overline">
            À planifier
          </h3>
          <ul className="flex flex-wrap gap-2">
            {loose.slice(0, SHOWN_LOOSE).map((task) => (
              <li key={task.id} className="max-w-full">
                <button
                  type="button"
                  onClick={() => openSheet(task)}
                  className="flex min-h-11 max-w-full items-center rounded-full border border-border bg-background px-4 text-sm transition-[scale] active:scale-96"
                >
                  <span className="sr-only">Choisir un jour : </span>
                  <span className="truncate">{task.title}</span>
                </button>
              </li>
            ))}
          </ul>
          {loose.length > SHOWN_LOOSE && (
            <p className="text-sm text-muted-foreground">
              {rest(loose.length - SHOWN_LOOSE)} dans ton planning
            </p>
          )}
        </section>
      )}
      {sheet}
    </div>
  );
}
