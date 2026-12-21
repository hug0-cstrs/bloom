import { cn } from "cn";
import { ChevronRightIcon, PlusIcon, TrendingUpIcon } from "lucide-react";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState, ScreenHeader, SectionHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MySpace } from "@/features/profile/my-space";
import { getProfile } from "@/features/profile/queries";
import { formatWeekdayFr, todayLocal } from "@/lib/dates";
import { HabitIcon } from "./icons";
import type { DayStatus } from "./logic";
import { getHabitOverview, type ArchivedHabit, type HabitSummary } from "./queries";

const FOCUS =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

const DOTS: Record<DayStatus, string> = {
  met: "bg-gold",
  missed: "bg-foreground/15",
  pending: "border-2 border-gold/70",
  off: "scale-50 bg-foreground/15",
};

const STATUS_LABELS: Record<DayStatus, string> = {
  met: "tenue",
  missed: "manquée",
  pending: "en cours",
  off: "jour libre",
};

const days = (count: number) => `${count} jour${count > 1 ? "s" : ""}`;

function TrackingHeader() {
  return (
    <ScreenHeader
      title="Mon suivi"
      subtitle="De petites attentions qui font fleurir"
      action={<MySpace />}
    />
  );
}

export async function TrackingScreen() {
  const { timeZone } = await getProfile();
  const { active, archived } = await getHabitOverview(todayLocal(timeZone), timeZone);

  return (
    <>
      <TrackingHeader />
      <section>
        <SectionHeader title="Mes habitudes" detail={active.length > 0 && "7 derniers jours"} />
        {active.length > 0 ? (
          <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {active.map((habit) => (
              <HabitCard key={habit.id} habit={habit} />
            ))}
          </ul>
        ) : (
          <BloomCard className="mt-4">
            <EmptyState
              title="Ton jardin attend ses premières graines"
              description="Une habitude, un petit geste par jour : c'est ainsi que tout fleurit."
              illustration="jardin-fleurs"
            />
          </BloomCard>
        )}
        <Link
          href="/suivi/habitudes/nouvelle"
          className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-6 w-full")}
        >
          <PlusIcon aria-hidden="true" />
          Nouvelle habitude
        </Link>
      </section>

      {archived.length > 0 && <Archived habits={archived} />}
    </>
  );
}

function HabitCard({ habit }: { habit: HabitSummary }) {
  const { id, name, icon, streak, week, met, of } = habit;
  return (
    <li>
      <Link
        href={`/suivi/habitudes/${id}`}
        className={cn(
          "block rounded-3xl border border-border/60 bg-card p-5 text-card-foreground shadow-soft",
          FOCUS,
        )}
      >
        <div className="flex items-start gap-3">
          <HabitIcon icon={icon} className="mt-1 size-5 shrink-0" />
          <h3 className="min-w-0 flex-1 font-display text-xl/7 wrap-break-word">{name}</h3>
          {streak > 0 && (
            <p className="flex shrink-0 items-center gap-1 rounded-full bg-gold/20 px-3 py-1 text-sm font-semibold">
              <TrendingUpIcon aria-hidden="true" className="size-4" />
              <span className="sr-only">Série de </span>
              {days(streak)}
            </p>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <ol aria-hidden="true" className="flex gap-2">
            {week.map((day) => (
              <li
                key={day.date}
                title={`${formatWeekdayFr(day.date)} : ${STATUS_LABELS[day.status]}`}
                className={cn("size-4 rounded-full", DOTS[day.status])}
              />
            ))}
          </ol>
          {of > 0 && (
            <p className="text-sm text-muted-foreground tabular-nums">
              <span aria-hidden="true">
                {met}/{of}
              </span>
              <span className="sr-only">
                Tenue {days(met)} sur {of} cette semaine
              </span>
            </p>
          )}
        </div>
      </Link>
    </li>
  );
}

function Archived({ habits }: { habits: ArchivedHabit[] }) {
  return (
    <details className="group mt-10">
      <summary
        className={cn(
          "flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full font-semibold [&::-webkit-details-marker]:hidden",
          FOCUS,
        )}
      >
        <ChevronRightIcon
          aria-hidden="true"
          className="size-5 transition-transform group-open:rotate-90"
        />
        Archivées ({habits.length})
      </summary>
      <ul className="mt-2 divide-y divide-border/60 rounded-3xl border border-border/60 bg-card">
        {habits.map(({ id, name, icon }) => (
          <li key={id}>
            <Link
              href={`/suivi/habitudes/${id}`}
              className={cn("flex min-h-14 items-center gap-3 rounded-3xl px-5", FOCUS)}
            >
              <HabitIcon icon={icon} className="size-5 shrink-0" />
              <span className="min-w-0 flex-1 wrap-break-word">{name}</span>
              <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function TrackingSkeleton() {
  return (
    <>
      <TrackingHeader />
      <SkeletonGroup className="space-y-3">
        <Skeleton className="h-6 w-40" />
        {[0, 1, 2].map((card) => (
          <Skeleton key={card} className="h-28 rounded-3xl" />
        ))}
      </SkeletonGroup>
    </>
  );
}
