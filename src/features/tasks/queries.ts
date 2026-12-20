import "server-only";
import { requireUser } from "@/lib/auth/session";
import { formatTimeFr, type LocalDate } from "@/lib/dates";

export type Priority = { id: string; title: string; time: string | null; done: boolean };

/** Les trois premières tâches prioritaires de la journée. */
export async function getPriorities(date: LocalDate): Promise<Priority[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("tasks")
    .select("id, title, due_time, completed_at")
    .eq("user_id", userId)
    .eq("due_date", date)
    .eq("is_priority", true)
    .order("position")
    .order("created_at")
    .limit(3);
  if (error) throw error;
  return data.map((task) => ({
    id: task.id,
    title: task.title,
    time: task.due_time && formatTimeFr(task.due_time),
    done: task.completed_at !== null,
  }));
}
