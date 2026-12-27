import { z } from "zod";

const id = z.uuid();

const fields = z.object({
  title: z.string().trim().min(1).max(200),
  notes: z
    .string()
    .trim()
    .max(5000)
    .transform((notes) => notes || null)
    .nullable(),
  /** Sans date : « À planifier ». */
  dueDate: z.iso.date().nullable(),
  dueTime: z.iso.time().nullable(),
  isPriority: z.boolean(),
});

/** Une heure sans date n'a pas de sens : elle est ignorée. */
const withoutOrphanTime = <T extends z.output<typeof fields>>(task: T): T =>
  task.dueDate ? task : { ...task, dueTime: null };

export const CreateTaskSchema = fields.transform(withoutOrphanTime);
export const UpdateTaskSchema = fields.extend({ id }).transform(withoutOrphanTime);
export const ToggleTaskSchema = z.object({
  id,
  done: z.boolean(),
  /** Moment du geste, quand il a attendu le réseau. */
  at: z.iso.datetime().optional(),
});
export const DeleteTaskSchema = z.object({ id });
/** Les tâches d'une liste, dans leur nouvel ordre. */
export const ReorderTasksSchema = z.object({ ids: z.array(id).min(1).max(500) });

/** Tâche supprimée, gardée par l'écran le temps de pouvoir annuler. */
export const RestoreTaskSchema = fields.extend({
  id,
  position: z.int(),
  completedAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});

export type TaskInput = z.output<typeof fields>;
export type DeletedTask = z.output<typeof RestoreTaskSchema>;
export type Task = TaskInput & { id: string; done: boolean };
