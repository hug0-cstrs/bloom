import "server-only";
import { requireUser } from "@/lib/auth/session";
import { isActiveOn, type LocalDate } from "@/lib/dates";
import { z } from "zod";
import { totalMinutes } from "./logic";
import { MOMENTS, STEP_GUIDES, type Moment, type RoutineInput, type StepGuide } from "./schemas";

export type RoutineProgress = {
  id: string;
  name: string;
  moment: Moment;
  done: number;
  total: number;
  /** Prochaine étape, absente une fois la routine terminée. */
  next: string | undefined;
};

/** Première routine de ce moment prévue ce jour-là. */
export async function getRoutine(moment: Moment, date: LocalDate): Promise<RoutineProgress | null> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("routines")
    .select("id, name, days_of_week, routine_steps(title), routine_completions(steps_done)")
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
  return {
    id: routine.id,
    name: routine.name,
    moment,
    done,
    total,
    next: routine.routine_steps[done]?.title,
  };
}

export type RoutineSummary = {
  id: string;
  name: string;
  moment: Moment;
  days: number[];
  steps: number;
  minutes: number;
  /** Étapes faites aujourd'hui ; absent si la routine ne se fait pas ce jour-là. */
  done: number | null;
};

export async function getRoutines(date: LocalDate): Promise<RoutineSummary[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("routines")
    .select(
      "id, name, moment, days_of_week, routine_steps(duration_minutes), routine_completions(steps_done)",
    )
    .eq("user_id", userId)
    .eq("routine_completions.completed_on", date)
    .order("position")
    .order("created_at");
  if (error) throw error;

  return data.map((routine) => {
    const steps = routine.routine_steps.length;
    const done = Math.min(routine.routine_completions[0]?.steps_done ?? 0, steps);
    return {
      id: routine.id,
      name: routine.name,
      moment: toMoment(routine.moment),
      days: routine.days_of_week,
      steps,
      minutes: totalMinutes(
        routine.routine_steps.map(({ duration_minutes }) => ({
          durationMinutes: duration_minutes,
        })),
      ),
      done: isActiveOn(routine.days_of_week, date) ? done : null,
    };
  });
}

/** Routine à modifier, telle que le formulaire l'attend. `null` si elle n'existe plus. */
export async function getRoutineInput(id: string): Promise<RoutineInput | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("routines")
    .select(
      "id, name, moment, scheduled_time, days_of_week, routine_steps(title, description, duration_minutes, opens)",
    )
    .eq("id", id)
    .eq("user_id", userId)
    .order("position", { referencedTable: "routine_steps" })
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    moment: toMoment(data.moment),
    scheduledTime: data.scheduled_time?.slice(0, 5) ?? null,
    days: data.days_of_week,
    steps: data.routine_steps.map(toStep),
  };
}

export type RoutinePlay = {
  id: string;
  name: string;
  moment: Moment;
  steps: ReturnType<typeof toStep>[];
  /** Étapes déjà passées aujourd'hui, faites ou sautées. */
  done: number;
};

/** Routine à jouer ce jour-là. `null` si elle n'existe plus ou n'a pas d'étape. */
export async function getRoutinePlay(id: string, date: LocalDate): Promise<RoutinePlay | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("routines")
    .select(
      "id, name, moment, routine_steps(title, description, duration_minutes, opens), routine_completions(steps_done)",
    )
    .eq("id", id)
    .eq("user_id", userId)
    .eq("routine_completions.completed_on", date)
    .order("position", { referencedTable: "routine_steps" })
    .maybeSingle();
  if (error) throw error;
  if (!data || data.routine_steps.length === 0) return null;
  const steps = data.routine_steps.map(toStep);
  return {
    id: data.id,
    name: data.name,
    moment: toMoment(data.moment),
    steps,
    done: Math.min(data.routine_completions[0]?.steps_done ?? 0, steps.length),
  };
}

function toStep(row: {
  title: string;
  description: string | null;
  duration_minutes: number | null;
  opens: string | null;
}) {
  return {
    title: row.title,
    description: row.description,
    durationMinutes: row.duration_minutes,
    opens: STEP_GUIDES.find((guide): guide is StepGuide => guide === row.opens) ?? null,
  };
}

/** La base n'accepte que ces moments ; le repli ne sert qu'à rassurer TypeScript. */
function toMoment(value: string): Moment {
  return (MOMENTS as readonly string[]).includes(value) ? (value as Moment) : "autre";
}
