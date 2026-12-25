import { cn } from "cn";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { Illustration } from "@/components/bloom/illustration";
import { EmptyState } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MOOD_ICONS } from "@/features/checkins/mood-icons";
import { MOODS } from "@/features/checkins/moods";
import { FlowerRow } from "@/features/garden/bloom-garden";
import { flowerWeek, weekLabel, type FlowerWeek } from "@/features/garden/logic";
import { getGardenDays } from "@/features/garden/queries";
import { JournalLock } from "@/features/journal/lock-screen";
import { getProfile } from "@/features/profile/queries";
import type { Period } from "@/features/tracking/period";
import { isoDow, todayLocal, WEEKDAYS, type LocalDate } from "@/lib/dates";
import { KeepImage } from "./keep-image";
import {
  hasGarden,
  isQuiet,
  readWeek,
  summarize,
  weekHref,
  type ReviewDay,
  type WeekSummary,
} from "./logic";
import { ClosedMoments, Moments } from "./moments";
import { getReviewDays } from "./queries";

const COLUMN = "mx-auto w-full max-w-md lg:max-w-4xl";
const LAYOUT = "mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start lg:gap-8";
const ROUND = cn(
  buttonVariants({ variant: "ghost", size: "icon" }),
  "bg-glass shadow-soft backdrop-blur-xl",
);

function Header({ children }: { children: ReactNode }) {
  return (
    <header className="pt-safe-6">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <Link href="/jardin" aria-label="Retour au jardin" className={ROUND}>
          <ChevronLeftIcon />
        </Link>
        <p className="type-overline">Page de grimoire</p>
      </div>
      <h1 className="mt-4 type-title">Mon bilan de la semaine</h1>
      <div className="mt-4 flex min-h-11 items-center justify-between gap-2">{children}</div>
    </header>
  );
}

function WeekNav({ period, today }: { period: Period; today: LocalDate }) {
  return (
    <>
      <Link
        href={weekHref(period.previous, today)}
        aria-label="Semaine précédente"
        className={ROUND}
      >
        <ChevronLeftIcon />
      </Link>
      <p className="font-semibold">{period.label}</p>
      {period.next ? (
        <Link href={weekHref(period.next, today)} aria-label="Semaine suivante" className={ROUND}>
          <ChevronRightIcon />
        </Link>
      ) : (
        // Garde l'alignement : l'avenir ne se consulte pas.
        <span aria-hidden="true" className="size-11" />
      )}
    </>
  );
}

export async function ReviewScreen({ searchParams }: Pick<PageProps<"/bilan">, "searchParams">) {
  const [{ timeZone }, { semaine }] = await Promise.all([getProfile(), searchParams]);
  const today = todayLocal(timeZone);
  const period = readWeek(semaine, today);
  const [gardenDays, days] = await Promise.all([
    getGardenDays(period.days[0]!),
    getReviewDays(period.days),
  ]);
  const garden = flowerWeek(gardenDays, today);
  const summary = summarize(period, garden, days);

  return (
    <div className={COLUMN}>
      <Header>
        <WeekNav period={period} today={today} />
      </Header>
      <div key={summary.monday} className={LAYOUT}>
        {isQuiet(garden, summary) ? (
          <BloomCard>
            <EmptyState
              title="Une page encore blanche"
              description="Certaines semaines se vivent sans se noter."
              illustration="grimoire-livre"
            />
          </BloomCard>
        ) : (
          <KeepImage summary={summary}>
            <GrimoirePage garden={garden} days={days} week={period.days} summary={summary} />
          </KeepImage>
        )}
        <JournalLock closed={ClosedMoments}>
          <Moments days={period.days} />
        </JournalLock>
      </div>
    </div>
  );
}

/** La page dont l'image reprend les fleurs, le ciel et les chiffres. Jamais le journal. */
function GrimoirePage({
  garden,
  days,
  week,
  summary,
}: {
  garden: FlowerWeek;
  days: ReviewDay[];
  week: LocalDate[];
  summary: WeekSummary;
}) {
  const flowers = hasGarden(garden);
  return (
    <BloomCard className="relative overflow-hidden p-0">
      <div className="relative h-64">
        <Illustration
          name="jardin-semaine"
          className="absolute inset-0 h-full mask-b-from-45% mask-b-to-100% object-cover object-[50%_35%] dark:hidden"
        />
        <Illustration
          name="jardin-nocturne"
          className="absolute inset-0 hidden h-full mask-b-from-45% mask-b-to-100% object-cover object-[30%_50%] dark:block"
        />
        {flowers && (
          <div data-flowers="">
            <FlowerRow flowers={garden.flowers} className="absolute inset-x-4 bottom-0" />
          </div>
        )}
      </div>
      <div className="space-y-6 px-6 pt-5 pb-8 text-center">
        <div className="space-y-1">
          <h2 className="type-section text-balance">{summary.title}</h2>
          {flowers && <p className="text-sm text-muted-foreground">{weekLabel(garden)}</p>}
        </div>
        {summary.mood && (
          <section aria-labelledby="bilan-ciel" className="space-y-3">
            <h3 id="bilan-ciel" className="font-sans type-overline">
              Mon ciel
            </h3>
            <MoodRow days={days} week={week} />
            <p>{summary.mood}</p>
          </section>
        )}
        {summary.figures.length > 0 && (
          <dl className="flex justify-center gap-4">
            {summary.figures.map(({ name, value, detail }) => (
              <div key={name} className="min-w-0 flex-1">
                <dt className="type-overline">{name}</dt>
                <dd className="mt-1 font-display text-2xl/8">{value}</dd>
                <dd className="text-sm text-balance text-muted-foreground">{detail}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {/* Filet doré d'une page de grimoire. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 rounded-2xl border border-gold/70"
      />
    </BloomCard>
  );
}

function MoodRow({ days, week }: { days: ReviewDay[]; week: LocalDate[] }) {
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

export function ReviewSkeleton() {
  return (
    <div className={COLUMN}>
      <Header>
        <Skeleton className="mx-auto h-5 w-48" />
      </Header>
      <SkeletonGroup className={LAYOUT}>
        <Skeleton className="h-140 rounded-3xl" />
        <Skeleton className="h-64 rounded-3xl" />
      </SkeletonGroup>
    </div>
  );
}
