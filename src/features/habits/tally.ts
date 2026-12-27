import { push, usePending } from "@/features/offline/use-outbox";
import type { LocalDate } from "@/lib/dates";
import { clampValue, reachesGoal } from "./logic";

type Counted = { id: string; value: number; target: number };

/** Ajoute ou retire, pour la journée affichée. Faux si la page ne permet plus de noter. */
export function addToHabit(
  date: LocalDate,
  { id, value, target }: Counted,
  delta: number,
): boolean {
  return push("habit", { id, date, delta, goal: reachesGoal(value, delta, target) });
}

/** Rend la valeur d'une habitude, gestes en attente compris. */
export function usePendingValue(date: LocalDate | null) {
  const pending = usePending("habit");
  return ({ id, value }: Pick<Counted, "id" | "value">): number =>
    pending
      .filter(({ input }) => input.id === id && input.date === date)
      .reduce((total, { input }) => clampValue(total + input.delta), value);
}
