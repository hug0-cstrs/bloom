/** Valeur maximale de `habit_logs.value`. */
export const MAX_VALUE = 10_000;

export function clampValue(value: number): number {
  return Math.min(Math.max(value, 0), MAX_VALUE);
}

/** Vrai quand ce changement fait atteindre l'objectif, pas quand il était déjà atteint. */
export function reachesGoal(value: number, delta: number, target: number): boolean {
  return value < target && value + delta >= target;
}
