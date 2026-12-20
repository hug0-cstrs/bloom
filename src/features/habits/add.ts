import { toast } from "sonner";
import type { LocalDate } from "@/lib/dates";
import { succeeds } from "@/lib/notify";
import { incrementHabit } from "./actions";
import { reachesGoal } from "./logic";
import type { Habit } from "./queries";

/** Enregistre un changement et fête l'objectif atteint. À appeler dans une transition. */
export async function addToHabit(habit: Habit, date: LocalDate, delta: number): Promise<void> {
  const saved = await succeeds(incrementHabit({ id: habit.id, date, delta }));
  if (saved && reachesGoal(habit.value, delta, habit.target)) {
    toast.success("Une fleur de plus dans ton jardin 🌸");
  }
}
