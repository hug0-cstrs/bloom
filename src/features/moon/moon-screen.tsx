import { BellIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "cn";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { Illustration } from "@/components/bloom/illustration";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getPage } from "@/features/grimoire/library";
import { getProfile } from "@/features/profile/queries";
import { formatDayMonthFr, formatLongFr, ofMonthFr, todayLocal } from "@/lib/dates";
import { moonOn } from "@/lib/moon";
import { MoonBoard, type ShownMoon } from "./moon-board";
import {
  comingMoons,
  dayHref,
  moonMonth,
  readMoonParams,
  RITUALS,
  type ComingMoon,
  type DatedMoon,
} from "./view";

const shown = (moon: DatedMoon): ShownMoon => ({ ...moon, label: formatLongFr(moon.date) });

/** À rendre sous `<Suspense>` : la journée dépend du fuseau du profil. */
export async function MoonScreen({
  searchParams,
}: Pick<PageProps<"/grimoire/lune">, "searchParams">) {
  const [{ timeZone }, params] = await Promise.all([getProfile(), searchParams]);
  const today = todayLocal(timeZone);
  const { month, day } = readMoonParams(params, today);
  const { days, previous, next } = moonMonth(month, today, timeZone);
  const coming = comingMoons(today, timeZone);

  return (
    <MoonBoard
      tonight={shown({ date: today, ...moonOn(today, timeZone) })}
      asked={day}
      title={`Cycle ${ofMonthFr(month, today)}`}
      days={days.map(shown)}
      previous={previous}
      next={next}
      coming={coming.map((moon) => ({
        ...moon,
        href: dayHref(moon.date),
        label: formatDayMonthFr(moon.date),
      }))}
    >
      <Link
        href="/profil/rappels"
        className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "mt-3 w-full")}
      >
        <BellIcon data-icon="inline-start" />
        Rappels de lune
      </Link>
      <SuggestedRitual moon={coming[0]} />
    </MoonBoard>
  );
}

/** Celui de la prochaine lune, nouvelle ou pleine. */
function SuggestedRitual({ moon }: { moon: ComingMoon }) {
  const page = getPage("rituels", RITUALS[moon.phase]);
  if (!page) return null;
  const { href, title, illustration, correspondences } = page;
  return (
    <BloomCard className="relative mt-3 flex items-center gap-4 bg-linear-to-br from-lavender to-card p-4 transition-[scale] duration-200 ease-soft active:scale-98">
      {illustration && (
        <span className="size-20 shrink-0 overflow-hidden rounded-2xl">
          <Illustration name={illustration} sizes="80px" className="size-20 object-cover" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="type-overline">Rituel suggéré</p>
        <h2 className="mt-1 font-display text-lg/6 font-medium">
          <Link
            href={href}
            className="after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {title}
          </Link>
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {[correspondences.Durée, `${moon.name.toLowerCase()} ${moon.when}`]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
    </BloomCard>
  );
}

/** Mêmes hauteurs que l'écran. Six rangées au plus : le mois peut en compter une de moins. */
export function MoonScreenSkeleton() {
  return (
    <SkeletonGroup className="lg:grid lg:grid-cols-[2fr_3fr] lg:items-start lg:gap-x-10">
      <div>
        <Skeleton className="mx-auto mt-2 size-36 rounded-full lg:size-48" />
        <Skeleton className="mx-auto mt-6 h-4 w-20" />
        <Skeleton className="mx-auto mt-2 h-10 w-64 max-w-full" />
        <Skeleton className="mx-auto mt-2 h-5 w-52" />
        <Skeleton className="mx-auto mt-2 h-10 w-60" />
      </div>
      <div>
        <Skeleton className="mt-4 h-112 rounded-3xl lg:mt-0" />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Skeleton className="h-32 rounded-3xl" />
          <Skeleton className="h-32 rounded-3xl" />
        </div>
        <Skeleton className="mx-auto mt-6 h-6 w-40" />
        <Skeleton className="mt-6 h-28 rounded-3xl" />
      </div>
    </SkeletonGroup>
  );
}
