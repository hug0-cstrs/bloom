import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { MOOD_ICONS } from "@/features/checkins/mood-icons";
import { MOODS } from "@/features/checkins/moods";
import { addLocalMonths, formatLongFr, isoDow, WEEKDAYS, type LocalDate } from "@/lib/dates";
import { FOCUS } from "./entry-card";
import { listHref, monthTitle, type ListView } from "./list-params";
import type { MonthDay } from "./queries";

/** Colonne du 1er du mois, de lundi à dimanche. */
const FIRST_COLUMN = [
  "col-start-1",
  "col-start-2",
  "col-start-3",
  "col-start-4",
  "col-start-5",
  "col-start-6",
  "col-start-7",
] as const;

/** Le ciel de chaque journée du mois. Toucher un jour montre ses pages. */
export function MoodCalendar({
  view: { filter, day: selected, month },
  days,
  today,
}: {
  view: ListView;
  days: MonthDay[];
  today: LocalDate;
}) {
  const noted = days.filter((day) => day.mood).length;
  const next = addLocalMonths(month, 1);

  return (
    <BloomCard className="mt-6 px-4 lg:mx-auto lg:max-w-lg">
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1 pl-1">
          <h2 className="type-section text-balance">{monthTitle(month, today)}</h2>
          <p className="text-sm text-muted-foreground tabular-nums">
            {noted}/{days.length} jours notés
          </p>
        </div>
        <MonthLink href={listHref({ filter, month: addLocalMonths(month, -1) }, today)} previous />
        {next <= today ? (
          <MonthLink href={listHref({ filter, month: next }, today)} />
        ) : (
          // L'avenir ne se consulte pas.
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center opacity-30">
            <ChevronRightIcon className="size-5" />
          </span>
        )}
      </div>

      <div aria-hidden="true" className="mt-3 grid grid-cols-7 text-center text-xs font-semibold">
        {WEEKDAYS.map(({ day, short }) => (
          <span key={day} className="py-1 text-muted-foreground">
            {short}
          </span>
        ))}
      </div>
      <ol className="grid grid-cols-7">
        {days.map((day, index) => (
          <li key={day.date} className={cn(index === 0 && FIRST_COLUMN[isoDow(day.date) - 1])}>
            <DayCell day={day} selected={day.date === selected} today={today} month={month} />
          </li>
        ))}
      </ol>
      <p className="mt-2 pl-1 text-sm text-muted-foreground">
        Un point sous la date : une page t&apos;y attend.
      </p>
    </BloomCard>
  );
}

function MonthLink({ href, previous = false }: { href: string; previous?: boolean }) {
  const Icon = previous ? ChevronLeftIcon : ChevronRightIcon;
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      aria-label={previous ? "Mois précédent" : "Mois suivant"}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-muted",
        FOCUS,
      )}
    >
      <Icon aria-hidden="true" className="size-5" />
    </Link>
  );
}

function DayCell({
  day: { date, mood, written },
  selected,
  today,
  month,
}: {
  day: MonthDay;
  selected: boolean;
  today: LocalDate;
  month: LocalDate;
}) {
  const Icon = mood && MOOD_ICONS[mood];
  const content = (
    <>
      <span aria-hidden="true" className="grid size-6 place-items-center">
        {Icon ? <Icon className="size-6" /> : <span className="size-1.5 rounded-full bg-border" />}
      </span>
      <span aria-hidden="true" className="text-xs font-semibold tabular-nums">
        {Number(date.slice(8))}
      </span>
      <span aria-hidden="true" className={cn("size-1 rounded-full", written && "bg-foreground")} />
    </>
  );
  const cell = "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl border";

  if (date > today) {
    return <div className={cn(cell, "border-transparent text-muted-foreground")}>{content}</div>;
  }
  // « 1 », comme à l'écran, et non « 1er » : la commande vocale cherche le texte affiché.
  const name = formatLongFr(date).replace("1er", "1");
  const label = [name, mood && MOODS[mood].label, written && "avec une page"]
    .filter(Boolean)
    .join(", ");
  return (
    <Link
      // Retoucher le jour choisi revient à toutes les pages.
      href={listHref(selected ? { month } : { day: date }, today)}
      scroll={false}
      prefetch={false}
      aria-label={label}
      aria-current={selected ? "true" : date === today ? "date" : undefined}
      className={cn(
        cell,
        "border-transparent transition-colors hover:bg-muted aria-[current=date]:border-border aria-[current=true]:border-ring aria-[current=true]:bg-sky",
        FOCUS,
      )}
    >
      {content}
    </Link>
  );
}
