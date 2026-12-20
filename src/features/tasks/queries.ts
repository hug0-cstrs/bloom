import "server-only";
import { requireUser } from "@/lib/auth/session";
import type { LocalDate } from "@/lib/dates";
import { MAX_PRIORITIES, TASK_COLUMNS, toTask } from "./logic";
import type { Task } from "./schemas";

/** Les premières tâches prioritaires de la journée. */
export async function getPriorities(date: LocalDate): Promise<Task[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .eq("user_id", userId)
    .eq("due_date", date)
    .eq("is_priority", true)
    .order("position")
    .order("created_at")
    .limit(MAX_PRIORITIES);
  if (error) throw error;
  return data.map(toTask);
}
