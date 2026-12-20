import type { Task } from "@/features/tasks/schemas";
import type { LocalDate } from "@/lib/dates";

export type PlanKind = "task" | "routine" | "reminder";

/** `time` au format `HH:MM:SS`, comme dans la base. `null` : dans la journée, sans horaire. */
export type PlanItem = {
  id: string;
  kind: PlanKind;
  title: string;
  detail: string;
  time: string | null;
  done: boolean;
  /** Pour une tâche, de quoi ouvrir sa feuille. */
  task?: Task;
};

/** Une journée prête à afficher : le navigateur n'a ni date ni lune à calculer. */
export type PlanDay = {
  date: LocalDate;
  /** « lundi 14 décembre » */
  label: string;
  /** « lun. » */
  weekday: string;
  day: number;
  moon: { name: string; illumination: number; waxing: boolean };
  items: PlanItem[];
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

export function taskItem(task: Task): PlanItem {
  return {
    id: task.id,
    kind: "task",
    title: task.title,
    detail: task.isPriority ? "Tâche · prioritaire" : "Tâche",
    time: task.dueTime,
    done: task.done,
    task,
  };
}

/** Changements affichés avant la réponse du serveur : tâche cochée, décochée ou retirée. */
export type Patch = Record<string, "done" | "todo" | "gone">;

export function applyPatch(items: PlanItem[], patch: Patch): PlanItem[] {
  return items.flatMap((item) => {
    const change = patch[item.id];
    if (!change || !item.task) return [item];
    if (change === "gone") return [];
    const done = change === "done";
    return [{ ...item, done, task: { ...item.task, done } }];
  });
}
