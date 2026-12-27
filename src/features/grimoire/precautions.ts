export const RISKS = ["pierre", "plante", "huile", "feu", "bain"] as const;
export type Risk = (typeof RISKS)[number];

const MEDICAL =
  "Rien ici ne remplace un avis médical. En cas de traitement, de maladie ou de doute, demande à un médecin ou à un pharmacien.";
const PREGNANCY =
  "Déconseillé pendant la grossesse et l'allaitement, et chez l'enfant, sauf avis médical.";

/** Textes relus une fois pour toutes les fiches (`docs/CONTENT.md` § 6.3). */
const TEXTS: Record<Risk, string[]> = {
  pierre: [
    MEDICAL,
    "Ne laisse jamais tremper une pierre dans une eau que tu vas boire : certaines contiennent des métaux, d'autres se dissolvent.",
    "Garde les petites pierres loin des jeunes enfants et des animaux, et ne mets jamais de collier à un bébé.",
  ],
  plante: [
    MEDICAL,
    PREGNANCY,
    "Ne consomme jamais une plante cueillie sans être certaine de l'avoir reconnue : certaines ressemblent à des espèces toxiques.",
  ],
  huile: [
    MEDICAL,
    PREGNANCY,
    "Une huile essentielle ne s'utilise jamais pure sur la peau, ni par la bouche. Garde-la loin des yeux et fais d'abord un essai au pli du coude.",
    "Range-la hors de portée des enfants et des animaux : certaines sont toxiques pour les chats et les chiens.",
  ],
  feu: ["Ne laisse jamais une flamme ou un encens sans surveillance, et aère la pièce ensuite."],
  bain: [
    "Préfère une eau tiède, et sors doucement si la tête te tourne. Demande un avis médical si tu es enceinte ou si tu as un souci de cœur ou de tension.",
  ],
};

/** Ce qui est propre à la fiche d'abord, puis les règles communes, sans répétition. */
export function precautionLines({ risks, notes }: { risks: Risk[]; notes: string[] }): string[] {
  return [...new Set([...notes, ...risks.flatMap((risk) => TEXTS[risk])])];
}
