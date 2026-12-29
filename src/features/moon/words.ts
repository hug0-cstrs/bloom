import type { MoonPhaseId } from "@/lib/moon";

/** Une phrase douce par phase, sous le nom de la lune. */
export const WORDS: Record<MoonPhaseId, string> = {
  new: "Le ciel se repose. Une page blanche pour tes intentions.",
  "waxing-crescent": "Un beau moment pour semer une envie.",
  "first-quarter": "À mi-chemin : choisis ce qui compte vraiment.",
  "waxing-gibbous": "La lumière grandit, tes projets aussi.",
  full: "Un beau moment pour poser tes intentions.",
  "waning-gibbous": "Le temps de savourer ce qui a fleuri.",
  "last-quarter": "Dépose ce dont tu n'as plus besoin.",
  "waning-crescent": "Ralentis un peu, un nouveau cycle approche.",
};
