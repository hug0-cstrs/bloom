import type { Task } from "./schemas";

/** Nombre de priorités par jour : au-delà, rien n'est vraiment prioritaire. */
export const MAX_PRIORITIES = 3;

export const TASK_COLUMNS = "id, title, notes, due_date, due_time, is_priority, completed_at";

type TaskRow = {
  id: string;
  title: string;
  notes: string | null;
  due_date: string | null;
  due_time: string | null;
  is_priority: boolean;
  completed_at: string | null;
};

export function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    dueDate: row.due_date,
    dueTime: row.due_time,
    isPriority: row.is_priority,
    done: row.completed_at !== null,
  };
}
