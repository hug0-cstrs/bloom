import { cn } from "cn";
import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { NoHabits } from "@/features/habits/habit-row";
import { getHabits } from "@/features/habits/queries";
import { getProfile } from "@/features/profile/queries";
import { todayLocal } from "@/lib/dates";
import { fr } from "@/lib/typography";
import { BloomGarden } from "./bloom-garden";
import { todayLine, weekTitle } from "./logic";
import { getGarden } from "./queries";

const COLUMN = "mx-auto w-full max-w-md lg:max-w-4xl";
const LAYOUT =
  "grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:items-center lg:gap-8";

function Header() {
  return (
    <header className="pt-safe-6 pb-6">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="Retour à Aujourd'hui"
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "bg-glass shadow-soft backdrop-blur-xl",
          )}
        >
          <ChevronLeftIcon />
        </Link>
        <p className="type-overline">Jardin de la semaine</p>
      </div>
      <h1 className="mt-4 type-title">Mon jardin Bloom</h1>
    </header>
  );
}

export async function GardenScreen() {
  const { timeZone } = await getProfile();
  const today = todayLocal(timeZone);
  const [week, habits] = await Promise.all([getGarden(today), getHabits(today)]);

  return (
    <div className={COLUMN}>
      <Header />
      {habits === null && week.blooms === 0 ? (
        <NoHabits />
      ) : (
        <div className={LAYOUT}>
          <BloomGarden week={week} />
          <BloomCard className="space-y-5">
            <div className="space-y-2">
              <h2 className="type-section text-balance">{fr(weekTitle(week))}</h2>
              <p>{fr(todayLine(week))}</p>
              <p className="text-sm text-muted-foreground">
                {fr(
                  "Une fleur s'ouvre quand au moins 80 % des habitudes du jour sont tenues. Une fois éclose, elle ne fane jamais.",
                )}
              </p>
            </div>
            <div className="space-y-2">
              <Link href="/bilan" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
                Voir mon bilan de la semaine
              </Link>
              <Link
                href="/suivi"
                className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "w-full")}
              >
                Voir mon suivi
              </Link>
            </div>
          </BloomCard>
        </div>
      )}
    </div>
  );
}

export function GardenSkeleton() {
  return (
    <div className={COLUMN}>
      <Header />
      <SkeletonGroup className={LAYOUT}>
        <Skeleton className="aspect-[7/8] rounded-3xl" />
        <Skeleton className="h-72 rounded-3xl" />
      </SkeletonGroup>
    </div>
  );
}
