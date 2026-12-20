import { localHour } from "@/lib/dates";

export type RoutineMoment = "matin" | "soir";

/** Routine à proposer : celle du matin de 5 h à 12 h, celle du soir dès 18 h, sinon aucune. */
export function routineMoment(instant: Date, timeZone: string): RoutineMoment | null {
  const hour = localHour(instant, timeZone);
  if (hour >= 18) return "soir";
  return hour >= 5 && hour < 12 ? "matin" : null;
}
