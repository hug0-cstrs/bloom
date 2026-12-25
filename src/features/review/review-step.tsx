import { cn } from "cn";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { flowerWeek } from "@/features/garden/logic";
import { getGardenDays } from "@/features/garden/queries";
import { periodOf } from "@/features/tracking/period";
import type { LocalDate } from "@/lib/dates";
import { isQuiet, summarize, weekHref } from "./logic";
import { MoodRow } from "./mood-row";
import { getReviewDays } from "./queries";

/** Étape « bilan » d'une routine : la semaine en quelques lignes, sans le journal. */
export async function ReviewStep({ monday, today }: { monday: LocalDate; today: LocalDate }) {
  const period = periodOf("semaine", monday, today);
  const [gardenDays, days] = await Promise.all([getGardenDays(monday), getReviewDays(period.days)]);
  const garden = flowerWeek(gardenDays, today);
  const summary = summarize(period, garden, days);
  return (
    <div className="space-y-4 text-center">
      <p className="type-overline">{period.label}</p>
      {isQuiet(garden, summary) ? (
        <p className="text-muted-foreground">Certaines semaines se vivent sans se noter.</p>
      ) : (
        <>
          <p className="font-display text-xl text-balance">{summary.title}</p>
          {summary.mood && (
            <div className="space-y-2">
              <MoodRow days={days} week={period.days} />
              <p className="text-sm text-muted-foreground">{summary.mood}</p>
            </div>
          )}
          {summary.figures.length > 0 && (
            <dl className="flex justify-center gap-4">
              {summary.figures.map(({ name, value }) => (
                <div key={name} className="min-w-0 flex-1">
                  <dt className="type-overline">{name}</dt>
                  <dd className="mt-1 font-display text-xl">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
      <Link
        href={weekHref(monday, today)}
        className={cn(buttonVariants({ variant: "ghost" }), "max-w-full")}
      >
        Lire le bilan complet
        <ChevronRightIcon aria-hidden="true" />
      </Link>
    </div>
  );
}
