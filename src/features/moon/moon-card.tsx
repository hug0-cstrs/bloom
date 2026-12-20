import { BloomCard } from "@/components/bloom/card";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { MoonPhase } from "@/components/bloom/moon-phase";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfile } from "@/features/profile/queries";
import { todayLocal } from "@/lib/dates";
import { moonOn, type MoonPhaseId } from "@/lib/moon";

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

/** À rendre sous `<Suspense>` : la journée dépend du fuseau du profil. */
export async function MoonCard() {
  const { timeZone } = await getProfile();
  const moon = moonOn(todayLocal(timeZone), timeZone);

  return (
    <BloomCard className="flex items-center gap-4">
      <MoonPhase illumination={moon.illumination} waxing={moon.waxing} className="size-16" />
      <div className="min-w-0">
        <p className="type-overline text-muted-foreground">La lune ce soir</p>
        <h2 className="mt-1 type-section">{moon.name}</h2>
        <p className="text-sm font-semibold">
          En {moon.sign} · éclairée à {Math.round(moon.illumination * 100)}&nbsp;%
        </p>
        <p className="mt-1 min-h-12 text-muted-foreground lg:min-h-0">{WORDS[moon.phase]}</p>
      </div>
    </BloomCard>
  );
}

/** Mêmes lignes que la carte, de la même hauteur. */
export function MoonCardSkeleton() {
  return (
    <SkeletonGroup>
      <BloomCard className="flex items-center gap-4">
        <Skeleton className="size-16 shrink-0 rounded-full" />
        <div className="flex-1">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-1 h-7 w-44" />
          <Skeleton className="h-5 w-52 max-w-full" />
          <Skeleton className="mt-1 h-12 lg:h-6" />
        </div>
      </BloomCard>
    </SkeletonGroup>
  );
}
