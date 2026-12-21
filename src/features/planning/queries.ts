import "server-only";
import { requireUser } from "@/lib/auth/session";
import { TASK_COLUMNS, toTask } from "@/features/tasks/logic";
import {
  addLocalDays,
  atLocalHour,
  isActiveOn,
  toLocalDate,
  toLocalTime,
  type LocalDate,
} from "@/lib/dates";
import { formatClock, formatEvery } from "@/features/reminders/logic";
import { sortPlan, taskItem, type PlanItem } from "./logic";

/** Tâches, routines et rappels des journées demandées, qui se suivent. */
export async function getPlan(
  dates: LocalDate[],
  timeZone: string,
): Promise<Map<LocalDate, PlanItem[]>> {
  const { supabase, userId } = await requireUser();
  const first = dates[0]!;
  const last = dates.at(-1)!;
  const [tasks, routines, reminders] = await Promise.all([
    supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .eq("user_id", userId)
      .gte("due_date", first)
      .lte("due_date", last)
      .order("position")
      .order("created_at"),
    supabase
      .from("routines")
      .select(
        "id, name, scheduled_time, days_of_week, routine_steps(id), routine_completions(completed_on, steps_done)",
      )
      .eq("user_id", userId)
      .not("scheduled_time", "is", null)
      .gte("routine_completions.completed_on", first)
      .lte("routine_completions.completed_on", last)
      .order("position")
      .order("created_at"),
    supabase
      .from("reminders")
      .select(
        "id, title, kind, fire_at, time_of_day, days_of_week, interval_minutes, window_start, window_end",
      )
      .eq("user_id", userId)
      .eq("enabled", true)
      // Un rappel lié double déjà sa routine ou sa tâche dans la journée.
      .is("source_id", null)
      .or(
        `kind.in.(recurring,interval),and(fire_at.gte.${atLocalHour(first, 0, timeZone).toISOString()},fire_at.lt.${atLocalHour(addLocalDays(last, 1), 0, timeZone).toISOString()})`,
      )
      .order("created_at"),
  ]);
  if (tasks.error) throw tasks.error;
  if (routines.error) throw routines.error;
  if (reminders.error) throw reminders.error;

  const routineItems = (date: LocalDate) =>
    routines.data
      .filter((routine) => isActiveOn(routine.days_of_week, date))
      .map((routine): PlanItem => {
        const steps = routine.routine_steps.length;
        const completion = routine.routine_completions.find((row) => row.completed_on === date);
        return {
          id: routine.id,
          kind: "routine",
          title: routine.name,
          detail: steps > 0 ? `Routine · ${steps} ${steps > 1 ? "étapes" : "étape"}` : "Routine",
          time: routine.scheduled_time,
          done: steps > 0 && (completion?.steps_done ?? 0) >= steps,
        };
      });

  const reminderItems = (date: LocalDate) =>
    reminders.data.flatMap((reminder): PlanItem[] => {
      const { kind, fire_at } = reminder;
      const isToday =
        kind === "once"
          ? fire_at !== null && toLocalDate(fire_at, timeZone) === date
          : isActiveOn(reminder.days_of_week, date);
      if (!isToday) return [];
      return [
        {
          id: reminder.id,
          kind: "reminder",
          title: reminder.title,
          detail:
            kind === "interval" && reminder.interval_minutes && reminder.window_end
              ? `Rappel · toutes les ${formatEvery(reminder.interval_minutes)} jusqu'à ${formatClock(reminder.window_end)}`
              : "Rappel",
          time:
            kind === "once" && fire_at
              ? toLocalTime(fire_at, timeZone)
              : kind === "interval"
                ? reminder.window_start
                : reminder.time_of_day,
          done: false,
        },
      ];
    });

  const taskRows = tasks.data.map(toTask);
  return new Map(
    dates.map((date) => [
      date,
      sortPlan([
        ...routineItems(date),
        ...taskRows.filter((task) => task.dueDate === date).map(taskItem),
        ...reminderItems(date),
      ]),
    ]),
  );
}

/** Tâches sans date. Celles cochées aujourd'hui restent visibles, pour pouvoir les décocher. */
export async function getUnscheduled(today: LocalDate, timeZone: string): Promise<PlanItem[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("tasks")
    .select(TASK_COLUMNS)
    .eq("user_id", userId)
    .is("due_date", null)
    .or(`completed_at.is.null,completed_at.gte.${atLocalHour(today, 0, timeZone).toISOString()}`)
    .order("position")
    .order("created_at");
  if (error) throw error;
  return data.map(toTask).map(taskItem);
}
