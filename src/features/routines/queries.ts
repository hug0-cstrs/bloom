import "server-only";
import { requireUser } from "@/lib/auth/session";
import { isActiveOn, type LocalDate } from "@/lib/dates";
import type { RoutineMoment } from "./logic";

export type RoutineProgress = {
  name: string;
  moment: RoutineMoment;
  done: number;
  total: number;
  /** Prochaine étape, absente une fois la routine terminée. */
  next: string | undefined;
};

export async function getRoutine(
  moment: RoutineMoment,
  date: LocalDate,
): Promise<RoutineProgress | null> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("routines")
    .select("name, days_of_week, routine_steps(title), routine_completions(steps_done)")
    .eq("user_id", userId)
    .eq("moment", moment)
    .eq("routine_completions.completed_on", date)
    .order("position")
    .order("created_at")
    .order("position", { referencedTable: "routine_steps" });
  if (error) throw error;

  const routine = data.find(
    ({ days_of_week, routine_steps }) => isActiveOn(days_of_week, date) && routine_steps.length > 0,
  );
  if (!routine) return null;
  const total = routine.routine_steps.length;
  // Des étapes ont pu être supprimées depuis.
  const done = Math.min(routine.routine_completions[0]?.steps_done ?? 0, total);
  return { name: routine.name, moment, done, total, next: routine.routine_steps[done]?.title };
}
