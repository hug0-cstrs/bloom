import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon, TimerIcon } from "lucide-react";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { Constellation } from "@/components/bloom/constellation";
import { ScreenHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { HabitsSection, HabitsSkeleton } from "@/features/habits/habit-list";
import { getHabitOverview, type HabitSummary } from "@/features/habits/queries";
import { MySpace } from "@/features/profile/my-space";
import { getProfile } from "@/features/profile/queries";
import { KIND_LABELS } from "@/features/workouts/logic";
import {
  formatWeekdayFr,
  isActiveOn,
  isoDow,
  todayLocal,
  WEEKDAYS,
  type LocalDate,
} from "@/lib/dates";
import { EnergyCard, SleepCard, WaterCard, type ChartData } from "./cards";
import {
  energySummary,
  formatSleep,
  plural,
  sleepSummary,
  sportSummary,
  waterSummary,
  type TrackedHabit,
  type TrackedWorkout,
} from "./logic";
import { periodHref, readPeriod, VIEW_LABELS, VIEWS, type Period } from "./period";
import { getTracking } from "./queries";

const FOCUS =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

const PERIOD_WORDS = {
  jour: { previous: "Jour précédent", next: "Jour suivant", span: "ce jour-là" },
  semaine: { previous: "Semaine précédente", next: "Semaine suivante", span: "cette semaine" },
  mois: { previous: "Mois précédent", next: "Mois suivant", span: "ce mois-ci" },
} as const;

/** Étiquettes des barres : initiales en semaine, quelques repères dans le mois. */
function barLabels(period: Period): string[] {
  if (period.view === "semaine") {
    return period.days.map((day) => WEEKDAYS[isoDow(day) - 1]!.short);
  }
  return period.days.map((day, index) => (index % 7 === 0 ? String(Number(day.slice(8))) : ""));
}

function chartOf(period: Period, values: (number | null)[], today: LocalDate, summary: string) {
  const highlight = period.days.indexOf(today);
  return {
    values,
    labels: barLabels(period),
    highlight: highlight === -1 ? undefined : highlight,
    summary,
  } satisfies ChartData;
}

type Search = { vue?: string | string[]; jour?: string | string[] };

export async function TrackingScreen({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ timeZone }, params] = await Promise.all([getProfile(), searchParams]);
  const today = todayLocal(timeZone);
  const period = readPeriod(params, today);
  const [data, overview] = await Promise.all([
    getTracking(period),
    getHabitOverview(today, timeZone),
  ]);
  const words = PERIOD_WORDS[period.view];
  // En vue Jour on note le jour affiché ; une période en cours se complète aujourd'hui.
  const noteDay = period.view === "jour" ? period.anchor : period.isCurrent ? today : null;

  const sleep = sleepSummary(period, data.checkins);
  const energy = energySummary(period, data.checkins);
  const water = data.water && waterSummary(period, data.water);
  const best = bestStreak(overview.active);

  return (
    <>
      <ScreenHeader overline={period.label} title="Mon suivi" action={<MySpace />} />
      <PeriodNav period={period} today={today} />

      <div
        key={`${period.view}-${period.anchor}`}
        className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <WaterCard
          habit={
            data.water && {
              id: data.water.id,
              name: data.water.name,
              unit: data.water.unit,
              target: data.water.target,
            }
          }
          date={noteDay}
          value={noteDay && data.water ? (data.water.logs[noteDay]?.value ?? 0) : 0}
          chart={{
            ...chartOf(
              period,
              water?.values ?? [],
              today,
              water
                ? `${String(water.average).replace(".", ",")} ${data.water?.unit ?? "verres"} par jour en moyenne ${words.span}`
                : "",
            ),
            goal: data.water?.target ?? 0,
          }}
          detail={
            water
              ? `${water.atGoal} jour${water.atGoal > 1 ? "s" : ""} sur ${water.days} à l'objectif`
              : ""
          }
        />
        <SleepCard
          date={period.view === "jour" ? period.anchor : null}
          minutes={data.checkins[period.anchor]?.sleep ?? null}
          average={sleep.average}
          chart={chartOf(
            period,
            sleep.values,
            today,
            sleep.average === null
              ? `Aucune nuit notée ${words.span}`
              : `${formatSleep(sleep.average)} de sommeil en moyenne ${words.span}, sur ${plural(sleep.nights, "nuit")}`,
          )}
        />
        <EnergyCard
          date={period.view === "jour" ? period.anchor : null}
          value={data.checkins[period.anchor]?.energy ?? null}
          average={energy.average}
        />
        <SportCard period={period} sport={data.sport} workouts={data.workouts} span={words.span} />
      </div>

      {best && (
        <BloomCard className="mt-3">
          <h2 className="font-sans text-[0.9375rem] font-semibold">Ta constellation</h2>
          <Constellation days={best.streak} />
          <p className="text-sm text-muted-foreground">
            {plural(best.streak, "jour")} d&apos;affilée pour {best.name}, ta constellation
            s&apos;agrandit.
          </p>
        </BloomCard>
      )}

      <HabitsSection active={overview.active} archived={overview.archived} />
    </>
  );
}

/** La plus longue série en cours, à partir de 2 jours. */
function bestStreak(habits: HabitSummary[]): HabitSummary | null {
  const best = habits.reduce<HabitSummary | null>(
    (top, habit) => (habit.streak > (top?.streak ?? 0) ? habit : top),
    null,
  );
  return best && best.streak >= 2 ? best : null;
}

function PeriodNav({ period, today }: { period: Period; today: LocalDate }) {
  const words = PERIOD_WORDS[period.view];
  const arrow = cn(
    "grid size-11 shrink-0 place-items-center rounded-full bg-glass shadow-soft backdrop-blur-xl",
    FOCUS,
  );
  return (
    <div className="flex items-center gap-2">
      <Link
        href={periodHref(period.view, period.previous, today)}
        aria-label={words.previous}
        className={arrow}
      >
        <ChevronLeftIcon aria-hidden="true" className="size-5" />
      </Link>
      <nav aria-label="Vue" className="flex-1">
        <ul className="grid grid-cols-3 rounded-full bg-glass p-1 shadow-soft backdrop-blur-xl">
          {VIEWS.map((view) => (
            <li key={view}>
              <Link
                href={periodHref(view, period.anchor, today)}
                aria-current={view === period.view ? "page" : undefined}
                className={cn(
                  "grid min-h-11 place-items-center rounded-full text-[0.9375rem] text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:shadow-soft",
                  FOCUS,
                )}
              >
                {VIEW_LABELS[view]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {period.next ? (
        <Link
          href={periodHref(period.view, period.next, today)}
          aria-label={words.next}
          className={arrow}
        >
          <ChevronRightIcon aria-hidden="true" className="size-5" />
        </Link>
      ) : (
        // Garde l'alignement : l'avenir ne se consulte pas.
        <span aria-hidden="true" className="size-11 shrink-0" />
      )}
    </div>
  );
}

/** Séances de la période. Toute la carte mène à « Mes séances », où elles se notent. */
function SportCard({
  period,
  sport,
  workouts,
  span,
}: {
  period: Period;
  sport: TrackedHabit | null;
  workouts: TrackedWorkout[];
  span: string;
}) {
  return (
    <BloomCard
      role="region"
      aria-labelledby="suivi-sport"
      className="relative flex flex-col gap-3 transition-[scale] duration-200 ease-soft active:scale-98"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="suivi-sport" className="font-sans text-[0.9375rem] font-semibold">
          Sport
        </h2>
        <TimerIcon aria-hidden="true" strokeWidth={1.5} className="size-5" />
      </div>
      {period.view === "jour" ? (
        <SportDay day={period.anchor} sport={sport} workouts={workouts} />
      ) : (
        <SportSpan period={period} sport={sport} workouts={workouts} span={span} />
      )}
      <Link
        href="/suivi/seances"
        className="mt-auto inline-flex items-center gap-1 text-sm font-semibold outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
      >
        Mes séances
        <ChevronRightIcon aria-hidden="true" className="size-4" />
      </Link>
    </BloomCard>
  );
}

function SportDay({
  day,
  sport,
  workouts,
}: {
  day: LocalDate;
  sport: TrackedHabit | null;
  workouts: TrackedWorkout[];
}) {
  const log = sport?.logs[day];
  const done = workouts.length > 0 || (log !== undefined && log.value >= log.target);
  const planned = sport !== null && isActiveOn(sport.days, day);
  return (
    <div>
      <p className="font-display text-2xl/8">
        {done ? "Séance faite" : planned ? "Pas encore" : "Jour de repos"}
      </p>
      <p className="text-sm text-muted-foreground">
        {workouts.length > 0
          ? workouts
              .map(({ kind, minutes }) =>
                [KIND_LABELS[kind], minutes && `${minutes}\u00a0min`].filter(Boolean).join(", "),
              )
              .join(" · ")
          : done
            ? `Bravo, ${formatWeekdayFr(day)} est tenu.`
            : sport?.name}
      </p>
    </div>
  );
}

function SportSpan({
  period,
  sport,
  workouts,
  span,
}: {
  period: Period;
  sport: TrackedHabit | null;
  workouts: TrackedWorkout[];
  span: string;
}) {
  const { sessions, planned } = sportSummary(period, sport, workouts);
  const segments = Math.max(planned, sessions);
  return (
    <>
      <div>
        <p className="font-display text-2xl/8">{plural(sessions, "séance")}</p>
        <p className="text-sm text-muted-foreground">{span}</p>
      </div>
      {planned > 0 && (
        <>
          <div aria-hidden="true" className="flex gap-1.5">
            {Array.from({ length: segments }, (_, index) => (
              <span
                key={index}
                className={cn(
                  "h-1.5 flex-1 rounded-full",
                  index < sessions ? "bg-sky" : "bg-foreground/10",
                )}
              />
            ))}
          </div>
          <p className="sr-only">
            {sessions} sur {planned} prévues
          </p>
        </>
      )}
    </>
  );
}

export function TrackingSkeleton() {
  return (
    <>
      <ScreenHeader title="Mon suivi" />
      <SkeletonGroup>
        <Skeleton className="h-12 rounded-full" />
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((card) => (
            <Skeleton key={card} className="h-48 rounded-3xl" />
          ))}
        </div>
      </SkeletonGroup>
      <HabitsSkeleton />
    </>
  );
}
