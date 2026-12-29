import { cn } from "cn";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BloomCard } from "@/components/bloom/card";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { MoonPhase } from "@/components/bloom/moon-phase";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfile } from "@/features/profile/queries";
import { EveningSky } from "@/features/weather/sky";
import { atLocalHour, todayLocal } from "@/lib/dates";
import { EVENING, moonOn } from "@/lib/moon";
import { WORDS } from "./words";

/** Remplacé par l'état du ciel quand une ville est choisie. */
const TITLE = "La lune ce soir";

/** En colonne sur ordinateur, où la carte est étroite et prend la hauteur de sa voisine. */
const LAYOUT = "flex items-center gap-4 lg:flex-col lg:items-start lg:justify-between";

/** Toute la carte mène à la page Lune. À rendre sous `<Suspense>` : la journée dépend du profil. */
export async function MoonCard() {
  const { timeZone } = await getProfile();
  const date = todayLocal(timeZone);
  const moon = moonOn(date, timeZone);

  return (
    <BloomCard
      className={cn(LAYOUT, "relative transition-[scale] duration-200 ease-soft active:scale-98")}
    >
      <MoonPhase illumination={moon.illumination} waxing={moon.waxing} className="size-16" />
      <div className="min-w-0">
        <p className="pr-7 type-overline text-muted-foreground">
          <Suspense fallback={TITLE}>
            <EveningSky at={atLocalHour(date, EVENING, timeZone)} fallback={TITLE} />
          </Suspense>
        </p>
        <h2 className="mt-1 type-section">
          <Link
            href="/grimoire/lune"
            className="after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
          >
            {moon.name}
          </Link>
        </h2>
        <p className="text-sm font-semibold">
          En {moon.sign} · éclairée à {Math.round(moon.illumination * 100)}&nbsp;%
        </p>
        <p className="mt-1 min-h-12 text-muted-foreground">{WORDS[moon.phase]}</p>
      </div>
      <ChevronRightIcon
        aria-hidden="true"
        className="absolute top-5 right-4 size-5 text-muted-foreground"
      />
    </BloomCard>
  );
}

/** Mêmes lignes que la carte, de la même hauteur. */
export function MoonCardSkeleton() {
  return (
    <SkeletonGroup className="grid grid-cols-1">
      <BloomCard className={LAYOUT}>
        <Skeleton className="size-16 shrink-0 rounded-full" />
        <div className="flex-1 lg:w-full lg:flex-none">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-1 h-7 w-44" />
          <Skeleton className="h-5 w-52 max-w-full" />
          <Skeleton className="mt-1 h-12" />
        </div>
      </BloomCard>
    </SkeletonGroup>
  );
}
