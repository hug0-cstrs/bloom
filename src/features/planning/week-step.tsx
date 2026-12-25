import { formatLongFr, isoDow, WEEKDAYS, type LocalDate } from "@/lib/dates";
import type { PlanItem } from "./logic";
import { getPlan, getUnscheduled } from "./queries";
import { WeekAhead } from "./week-ahead";

const openTasks = (items: PlanItem[] = []) =>
  items.flatMap(({ task }) => (task && !task.done ? [task] : []));

/** Étape « semaine à venir » d'une routine : les tâches de chaque jour, et celles sans date. */
export async function WeekStep({
  days,
  today,
  timeZone,
}: {
  days: LocalDate[];
  today: LocalDate;
  timeZone: string;
}) {
  const [plan, unscheduled] = await Promise.all([
    getPlan(days, timeZone),
    getUnscheduled(today, timeZone),
  ]);
  return (
    <WeekAhead
      days={days.map((date) => ({
        date,
        label: formatLongFr(date),
        weekday: WEEKDAYS[isoDow(date) - 1]!.name.slice(0, 3),
        day: Number(date.slice(8)),
        tasks: openTasks(plan.get(date)),
      }))}
      loose={openTasks(unscheduled)}
    />
  );
}
