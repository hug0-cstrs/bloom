import type { Task } from "@/features/tasks/schemas";

/** `time` au format `HH:MM:SS`, comme dans la base. `null` : dans la journée, sans horaire. */
export type PlanItem = {
  id: string;
  kind: "task" | "routine";
  title: string;
  detail: string;
  time: string | null;
  done: boolean;
  /** Pour une tâche, de quoi ouvrir sa feuille. */
  task?: Task;
};

/** Par heure, puis les éléments sans horaire. À égalité, l'ordre reçu est gardé. */
export function sortPlan(items: PlanItem[]): PlanItem[] {
  return items.toSorted((a, b) => {
    if (a.time === b.time) return 0;
    if (a.time === null) return 1;
    if (b.time === null) return -1;
    return a.time < b.time ? -1 : 1;
  });
}
