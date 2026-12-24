import { toast } from "sonner";
import type { LocalDate } from "@/lib/dates";
import { succeeds } from "@/lib/notify";
import { incrementHabit } from "./actions";
import { reachesGoal } from "./logic";
import type { Habit } from "./queries";

const GOAL_REACHED = "Une fleur de plus dans ton jardin 🌸";
const UNDO_MS = 5000;

/** Enregistre un changement et fête l'objectif atteint. À appeler dans une transition. */
export async function addToHabit(habit: Habit, date: LocalDate, delta: number): Promise<void> {
  const saved = await succeeds(incrementHabit({ id: habit.id, date, delta }));
  if (saved && reachesGoal(habit.value, delta, habit.target)) {
    toast.success(GOAL_REACHED);
  }
}

/**
 * Le tap qui ajoute 1. Il part vite, parfois par erreur : « Annuler » le retire pendant 5 s.
 * Un seul message par habitude, celui du dernier tap. À appeler dans une transition.
 */
export async function addOne(habit: Habit, date: LocalDate): Promise<void> {
  const change = (delta: number) => succeeds(incrementHabit({ id: habit.id, date, delta }));
  if (!(await change(1))) return;
  const options = {
    id: `habit-${habit.id}`,
    duration: UNDO_MS,
    action: { label: "Annuler", onClick: () => void change(-1) },
  };
  if (reachesGoal(habit.value, 1, habit.target)) toast.success(GOAL_REACHED, options);
  else {
    const count = `${habit.value + 1}/${habit.target} ${habit.unit ?? ""}`.trim();
    toast(`${habit.name}\u00A0: ${count}`, options);
  }
}
