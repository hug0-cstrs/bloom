import "server-only";
import { z } from "zod";
import type { LocalDate } from "@/lib/dates";
import type { PlanningView } from "./url";

/** Adresse modifiable à la main : tout ce qui n'est pas une date plausible vaut aujourd'hui. */
const Day = z.iso.date().refine((date) => date >= "2000-01-01" && date <= "2099-12-31");

/** Élément à ouvrir, demandé par une notification. */
const Id = z.uuid().optional().catch(undefined);

export function readPlanningParams(
  params: Record<string, string | string[] | undefined>,
  today: LocalDate,
): { date: LocalDate; view: PlanningView; taskId?: string; reminderId?: string } {
  return {
    taskId: Id.parse(params.tache),
    reminderId: Id.parse(params.rappel),
    date: Day.catch(today).parse(params.jour),
    view: params.vue === "semaine" ? "semaine" : "jour",
  };
}
