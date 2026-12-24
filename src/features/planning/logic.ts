import type { Reminder } from "@/features/reminders/schemas";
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
  /** Pour une tâche ou un rappel, de quoi ouvrir sa feuille. */
  task?: Task;
  reminder?: Reminder;
  /** Pour une routine, l'écran à ouvrir et ce qu'on va y faire. */
  link?: { href: string; verb: "Ouvrir" | "Modifier" };
};

/** Élément visé par une notification, avec le jour où le montrer. */
export type PlanTarget = { date: LocalDate; task?: Task; reminder?: Reminder };

/** Une routine se suit le jour même ; les autres jours, on ne peut que la préparer. */
export function routineLink(id: string, date: LocalDate, today: LocalDate): PlanItem["link"] {
  return date === today
    ? { href: `/routines/${id}/lecture`, verb: "Ouvrir" }
    : { href: `/routines/${id}`, verb: "Modifier" };
}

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

/** Changements affichés avant la réponse du serveur. */
export type Patch = {
  state?: Record<string, "done" | "todo" | "gone">;
  /** Rang des tâches rangées à la main. */
  rank?: Record<string, number>;
};

export function mergePatch(current: Patch, change: Patch): Patch {
  return {
    state: { ...current.state, ...change.state },
    rank: { ...current.rank, ...change.rank },
  };
}

export function rankOf(ids: string[]): Record<string, number> {
  return Object.fromEntries(ids.map((id, index) => [id, index]));
}

export function applyPatch(items: PlanItem[], { state = {}, rank = {} }: Patch): PlanItem[] {
  const patched = items.flatMap((item) => {
    const change = state[item.id];
    if (!change || !item.task) return [item];
    if (change === "gone") return [];
    const done = change === "done";
    return [{ ...item, done, task: { ...item.task, done } }];
  });
  // Seuls les éléments rangés échangent leurs places : les autres ne bougent pas.
  const ranked = patched
    .filter((item) => item.id in rank)
    .sort((a, b) => rank[a.id]! - rank[b.id]!);
  return patched.map((item) => (item.id in rank ? ranked.shift()! : item));
}
