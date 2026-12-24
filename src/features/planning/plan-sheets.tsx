"use client";

import { useReminderSheet } from "@/features/reminders/reminder-sheet";
import { useTaskSheet, type TaskDraft } from "@/features/tasks/task-sheet";
import type { PlanItem, PlanTarget } from "./logic";

/**
 * Feuilles des éléments d'une journée : `openItem` ouvre celle qui convient, `sheets` se
 * place à côté de la liste. `target` : l'élément déjà ouvert à l'arrivée.
 */
export function usePlanSheets(draft: TaskDraft, target?: PlanTarget | null) {
  const task = useTaskSheet(target?.task ?? draft, target?.task !== undefined);
  const reminder = useReminderSheet(target?.reminder);
  return {
    openTask: task.openSheet,
    openItem(item: PlanItem) {
      if (item.task) task.openSheet(item.task);
      else if (item.reminder) reminder.openReminder(item.reminder);
    },
    sheets: (
      <>
        {task.sheet}
        {reminder.sheet}
      </>
    ),
  };
}
