"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction, type ActionContext } from "@/lib/actions";
import { MAX_PRIORITIES } from "./logic";
import {
  CreateTaskSchema,
  DeleteTaskSchema,
  ReorderTasksSchema,
  RestoreTaskSchema,
  ToggleTaskSchema,
  UpdateTaskSchema,
  type DeletedTask,
  type TaskInput,
} from "./schemas";

const GONE = "Cette tâche n'existe plus.";

const toRow = (task: TaskInput) => ({
  title: task.title,
  notes: task.notes,
  due_date: task.dueDate,
  due_time: task.dueTime,
  is_priority: task.isPriority,
});

/** Refuse une priorité de trop ce jour-là. `id` : la tâche modifiée, qui ne compte pas. */
async function checkPriorities(task: TaskInput, { supabase, userId }: ActionContext, id?: string) {
  if (!task.isPriority || !task.dueDate) return;
  let query = supabase
    .from("tasks")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("due_date", task.dueDate)
    .eq("is_priority", true);
  if (id) query = query.neq("id", id);
  const { count, error } = await query;
  if (error) throw error;
  if ((count ?? 0) >= MAX_PRIORITIES) {
    throw new ActionError(`Tu as déjà ${MAX_PRIORITIES} priorités ce jour-là. Garde l'essentiel.`);
  }
}

export const createTask = authedAction(CreateTaskSchema, async (task, context) => {
  await checkPriorities(task, context);
  const { supabase, userId } = context;

  // À la suite des tâches existantes.
  const last = await supabase
    .from("tasks")
    .select("position")
    .eq("user_id", userId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last.error) throw last.error;

  const position = (last.data?.position ?? -1) + 1;
  const { error } = await supabase
    .from("tasks")
    .insert({ ...toRow(task), position, user_id: userId });
  if (error) throw error;
  refresh();
});

export const updateTask = authedAction(UpdateTaskSchema, async ({ id, ...task }, context) => {
  await checkPriorities(task, context, id);
  const { data, error } = await context.supabase
    .from("tasks")
    .update(toRow(task))
    .eq("id", id)
    .eq("user_id", context.userId)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ActionError(GONE);
  refresh();
});

export const toggleTask = authedAction(ToggleTaskSchema, async ({ id, done, at }, context) => {
  // Jamais dans l'avenir, même si l'horloge de l'appareil avance.
  const completed = new Date(Math.min(Date.now(), at ? Date.parse(at) : Infinity)).toISOString();
  const { data, error } = await context.supabase
    .from("tasks")
    .update({ completed_at: done ? completed : null })
    .eq("id", id)
    .eq("user_id", context.userId)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ActionError(GONE);
  refresh();
});

/** Tout ou rien : la base refuse une liste qui contient une tâche disparue. */
export const reorderTasks = authedAction(ReorderTasksSchema, async ({ ids }, { supabase }) => {
  const { error } = await supabase.rpc("reorder_tasks", { p_ids: ids });
  // L'écran est relu même en cas d'échec : sa liste n'est plus à jour.
  if (!error || error.code === "P0002") refresh();
  if (error?.code === "P0002") throw new ActionError("Ta liste a changé entre-temps. Réessaie.");
  if (error) throw error;
});

/** Rend la tâche supprimée, pour que l'écran puisse proposer d'annuler. */
export const deleteTask = authedAction(
  DeleteTaskSchema,
  async ({ id }, { supabase, userId }): Promise<DeletedTask> => {
    const { data, error } = await supabase
      .from("tasks")
      .delete()
      .eq("id", id)
      .eq("user_id", userId)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ActionError(GONE);
    refresh();
    return {
      id: data.id,
      title: data.title,
      notes: data.notes,
      dueDate: data.due_date,
      dueTime: data.due_time,
      isPriority: data.is_priority,
      position: data.position,
      completedAt: data.completed_at,
      createdAt: data.created_at,
    };
  },
);

export const restoreTask = authedAction(RestoreTaskSchema, async (task, { supabase, userId }) => {
  const { error } = await supabase.from("tasks").insert({
    ...toRow(task),
    id: task.id,
    position: task.position,
    completed_at: task.completedAt,
    created_at: task.createdAt,
    user_id: userId,
  });
  if (error) throw error;
  refresh();
});
