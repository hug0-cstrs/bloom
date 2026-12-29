import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { isoDow, WEEKDAYS, type LocalDate } from "@/lib/dates";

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

/** Un mois en grille, du lundi au dimanche. */
export function MonthGrid<Day extends { date: LocalDate }>({
  days,
  children,
}: {
  days: Day[];
  children: (day: Day) => ReactNode;
}) {
  return (
    <>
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
            {children(day)}
          </li>
        ))}
      </ol>
    </>
  );
}

/** Flèche vers le mois voisin. Sans adresse, le calendrier s'arrête là. */
export function MonthLink({ href, previous = false }: { href?: string; previous?: boolean }) {
  const Icon = previous ? ChevronLeftIcon : ChevronRightIcon;
  if (!href) {
    return (
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center opacity-30">
        <Icon className="size-5" />
      </span>
    );
  }
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      aria-label={previous ? "Mois précédent" : "Mois suivant"}
      className="grid size-11 shrink-0 place-items-center rounded-full transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <Icon aria-hidden="true" className="size-5" />
    </Link>
  );
}
