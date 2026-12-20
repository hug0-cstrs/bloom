import "server-only";
import { requireUser } from "@/lib/auth/session";
import { TASK_COLUMNS, toTask } from "@/features/tasks/logic";
import { isActiveOn, type LocalDate } from "@/lib/dates";
import { sortPlan, type PlanItem } from "./logic";

/** Tâches et routines prévues ce jour-là. */
export async function getDayPlan(date: LocalDate): Promise<PlanItem[]> {
  const { supabase, userId } = await requireUser();
  const [tasks, routines] = await Promise.all([
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .eq("user_id", userId)
      .eq("due_date", date)
      .order("position")
      .order("created_at"),
    supabase
      .from("routines")
      .select(
        "id, name, scheduled_time, days_of_week, routine_steps(id), routine_completions(steps_done)",
      )
      .eq("user_id", userId)
      .not("scheduled_time", "is", null)
      .eq("routine_completions.completed_on", date)
      .order("position")
      .order("created_at"),
  ]);
  if (tasks.error) throw tasks.error;
  if (routines.error) throw routines.error;

  return sortPlan([
    ...routines.data
      .filter((routine) => isActiveOn(routine.days_of_week, date))
      .map((routine): PlanItem => {
        const steps = routine.routine_steps.length;
        return {
          id: routine.id,
          kind: "routine",
          title: routine.name,
          detail: steps > 0 ? `Routine · ${steps} ${steps > 1 ? "étapes" : "étape"}` : "Routine",
          time: routine.scheduled_time,
          done: steps > 0 && (routine.routine_completions[0]?.steps_done ?? 0) >= steps,
        };
      }),
    ...tasks.data.map(toTask).map((task): PlanItem => ({
      id: task.id,
      kind: "task",
      title: task.title,
      detail: "Tâche",
      time: task.dueTime,
      done: task.done,
      task,
    })),
  ]);
}
