import { BloomCard } from "@/components/bloom/card";
import { Suspense } from "react";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { MoonPhase } from "@/components/bloom/moon-phase";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfile } from "@/features/profile/queries";
import { EveningSky } from "@/features/weather/sky";
import { atLocalHour, todayLocal } from "@/lib/dates";
import { EVENING, moonOn, type MoonPhaseId } from "@/lib/moon";

const WORDS: Record<MoonPhaseId, string> = {
  new: "Le ciel se repose. Une page blanche pour tes intentions.",
  "waxing-crescent": "Un beau moment pour semer une envie.",
  "first-quarter": "À mi-chemin : choisis ce qui compte vraiment.",
  "waxing-gibbous": "La lumière grandit, tes projets aussi.",
  full: "Un beau moment pour poser tes intentions.",
  "waning-gibbous": "Le temps de savourer ce qui a fleuri.",
  "last-quarter": "Dépose ce dont tu n'as plus besoin.",
  "waning-crescent": "Ralentis un peu, un nouveau cycle approche.",
};

/** Remplacé par l'état du ciel quand une ville est choisie. */
const TITLE = "La lune ce soir";

/** En colonne sur ordinateur, où la carte est étroite et prend la hauteur de sa voisine. */
const LAYOUT = "flex items-center gap-4 lg:flex-col lg:items-start lg:justify-between";

/** À rendre sous `<Suspense>` : la journée dépend du fuseau du profil. */
export async function MoonCard() {
  const { timeZone } = await getProfile();
  const date = todayLocal(timeZone);
  const moon = moonOn(date, timeZone);

  return (
    <BloomCard className={LAYOUT}>
      <MoonPhase illumination={moon.illumination} waxing={moon.waxing} className="size-16" />
      <div className="min-w-0">
        <p className="type-overline text-muted-foreground">
          <Suspense fallback={TITLE}>
            <EveningSky at={atLocalHour(date, EVENING, timeZone)} fallback={TITLE} />
          </Suspense>
        </p>
        <h2 className="mt-1 type-section">{moon.name}</h2>
        <p className="text-sm font-semibold">
          En {moon.sign} · éclairée à {Math.round(moon.illumination * 100)}&nbsp;%
        </p>
        <p className="mt-1 min-h-12 text-muted-foreground">{WORDS[moon.phase]}</p>
      </div>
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
