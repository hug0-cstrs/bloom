import { BloomCard } from "@/components/bloom/card";
import { MoonPhase } from "@/components/bloom/moon-phase";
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
    <BloomCard className="flex items-center gap-5">
      <MoonPhase illumination={moon.illumination} waxing={moon.waxing} className="size-16" />
      <div className="min-w-0">
        <p className="type-overline text-muted-foreground">La lune ce soir</p>
        <h2 className="mt-1 type-section">{moon.name}</h2>
        <p className="text-sm font-semibold">
          Lune en {moon.sign} · éclairée à {Math.round(moon.illumination * 100)}&nbsp;%
        </p>
        <p className="mt-1 text-muted-foreground">{WORDS[moon.phase]}</p>
      </div>
    </BloomCard>
  );
}
