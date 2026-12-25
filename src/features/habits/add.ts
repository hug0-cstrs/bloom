import { toast } from "sonner";
import type { LocalDate } from "@/lib/dates";
import { reportFailure } from "@/lib/notify";
import { incrementHabit } from "./actions";
import { reachesGoal } from "./logic";
import type { Habit } from "./queries";

/**
 * Enregistre un changement et fête l'objectif atteint. À appeler dans une transition.
 * Répond `false` si rien n'a été enregistré.
 */
export async function addToHabit(habit: Habit, date: LocalDate, delta: number): Promise<boolean> {
  const goal = reachesGoal(habit.value, delta, habit.target);
  const result = await incrementHabit({ id: habit.id, date, delta, goal }).catch(() => null);
  if (!result?.ok) {
    reportFailure(result);
    return false;
  }
  if (goal) {
    toast.success(
      result.data.bloomed ? "La fleur du jour est éclose 🌸" : "Bien joué, ton jardin grandit 🌱",
    );
  }
  return true;
}
