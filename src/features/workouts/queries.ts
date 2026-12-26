import "server-only";
import { requireUser } from "@/lib/auth/session";
import { toKind, type LastTime, type Workout } from "./logic";

/** Les séances les plus récentes. `more` : il en reste de plus anciennes. */
export async function getWorkouts(count: number): Promise<{ workouts: Workout[]; more: boolean }> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("workouts")
    .select(
      "id, workout_date, kind, duration_minutes, feeling, note, workout_sets(position, exercise, sets, reps, weight_kg)",
    )
    .eq("user_id", userId)
    .order("workout_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(count + 1);
  if (error) throw error;
  return {
    more: data.length > count,
    workouts: data.slice(0, count).map((row) => ({
      id: row.id,
      date: row.workout_date,
      kind: toKind(row.kind),
      minutes: row.duration_minutes,
      feeling: row.feeling,
      note: row.note ?? "",
      exercises: row.workout_sets
        .toSorted((a, b) => a.position - b.position)
        .map(({ exercise, sets, reps, weight_kg: weight }) => ({ exercise, sets, reps, weight })),
    })),
  };
}

/** Pour chaque exercice déjà noté, sa dernière fois, le plus récent en premier. */
export async function getLastExercises(): Promise<LastTime[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("last_exercises");
  if (error) throw error;
  return data.map((row) => ({
    exercise: row.exercise,
    sets: row.sets,
    reps: row.reps,
    weight: row.weight_kg,
    workout: row.workout_id,
    date: row.workout_date,
  }));
}
