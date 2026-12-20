import type { LocalDate } from "@/lib/dates";

export type PlanningView = "jour" | "semaine";

export function planningUrl(date: LocalDate, view: PlanningView): string {
  return `/planning?jour=${date}${view === "semaine" ? "&vue=semaine" : ""}`;
}
