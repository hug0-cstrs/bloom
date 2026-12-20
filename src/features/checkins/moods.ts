/** Valeurs de `daily_checkins.mood`, dans l'ordre d'affichage. */
export const MOOD_IDS = [
  "soleil",
  "eclaircie",
  "nuageux",
  "pluie",
  "orage",
  "arc_en_ciel",
] as const;

export type MoodId = (typeof MOOD_IDS)[number];

/** `reply` accueille chaque humeur telle qu'elle est : ni conseil, ni reproche.
 * Une seule ligne à 360 px, pour que la carte garde sa hauteur au tap. */
export const MOODS: Record<MoodId, { label: string; reply: string }> = {
  soleil: { label: "Soleil", reply: "Garde un peu de cette lumière." },
  eclaircie: { label: "Éclaircie", reply: "La lumière revient, doucement." },
  nuageux: { label: "Nuageux", reply: "Un ciel doux, c'est bien aussi." },
  pluie: { label: "Pluie", reply: "La pluie aussi fait pousser les fleurs." },
  orage: { label: "Orage", reply: "Les orages passent, toujours." },
  arc_en_ciel: { label: "Arc-en-ciel", reply: "Un peu de tout, et c'est très beau." },
};

export function toMoodId(value: unknown): MoodId | null {
  return MOOD_IDS.find((id) => id === value) ?? null;
}
