import { MOOD_ICONS } from "@/features/checkins/mood-icons";
import { MOODS } from "@/features/checkins/moods";
import { isoDow, WEEKDAYS, type LocalDate } from "@/lib/dates";
import type { ReviewDay } from "./logic";

/** La météo de chaque jour de la semaine. */
export function MoodRow({ days, week }: { days: ReviewDay[]; week: LocalDate[] }) {
  const moods = new Map(days.map((day) => [day.date, day.mood]));
  return (
    <ul data-moods="" className="flex">
      {week.map((date) => {
        const mood = moods.get(date);
        const Icon = mood && MOOD_ICONS[mood];
        const { name } = WEEKDAYS[isoDow(date) - 1]!;
        return (
          <li key={date} className="grid min-w-0 flex-1 place-items-center gap-1">
            {Icon ? (
              <Icon className="size-7" />
            ) : (
              <span aria-hidden="true" className="grid size-7 place-items-center">
                <span className="size-1.5 rounded-full bg-foreground/20" />
              </span>
            )}
            <span aria-hidden="true" className="text-xs text-muted-foreground capitalize">
              {name.slice(0, 3)}
            </span>
            <span className="sr-only">
              {name} : {mood ? MOODS[mood].label : "rien de noté"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
