import { cn } from "cn";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { MonthGrid, MonthLink } from "@/components/bloom/month";
import { MOOD_ICONS } from "@/features/checkins/mood-icons";
import { MOODS } from "@/features/checkins/moods";
import { addLocalMonths, formatLongFr, type LocalDate } from "@/lib/dates";
import { FOCUS } from "./entry-card";
import { listHref, monthTitle, type ListView } from "./list-params";
import type { MonthDay } from "./queries";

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
        {/* L'avenir ne se consulte pas. */}
        <MonthLink href={next <= today ? listHref({ filter, month: next }, today) : undefined} />
      </div>

      <MonthGrid days={days}>
        {(day) => (
          <DayCell day={day} selected={day.date === selected} today={today} month={month} />
        )}
      </MonthGrid>
      <p className="mt-2 pl-1 text-sm text-muted-foreground">
        Un point sous la date : une page t&apos;y attend.
      </p>
    </BloomCard>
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
