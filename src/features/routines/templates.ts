import type { Moment, StepGuide, StepInput } from "./schemas";

export type RoutineTemplate = {
  slug: string;
  name: string;
  moment: Moment;
  /** Mot d'ambiance affiché au-dessus du nom. */
  mood: string;
  days: number[];
  steps: StepInput[];
};

const step = (
  title: string,
  durationMinutes: number | null = null,
  opens: StepGuide | null = null,
): StepInput => ({ title, description: null, durationMinutes, opens });

/**
 * Modèles proposés. Les cinq premiers sont aussi créés à l'ouverture du compte, par la
 * fonction SQL `seed_defaults` : un test vérifie que les deux listes restent identiques.
 */
export const TEMPLATES: RoutineTemplate[] = [
  {
    slug: "matin",
    name: "Matin",
    moment: "matin",
    mood: "Éveil",
    days: [],
    steps: [
      step("Verre d'eau"),
      step("Étirements", 5),
      step("Nettoyant visage"),
      step("Sérum"),
      step("Crème + SPF"),
      step("Intention du jour"),
    ],
  },
  {
    slug: "soir",
    name: "Soir",
    moment: "soir",
    mood: "Apaisement",
    days: [],
    steps: [
      step("Démaquillage"),
      step("Nettoyant"),
      step("Sérum"),
      step("Crème de nuit"),
      step("Lecture", 15),
      step("Gratitude"),
    ],
  },
  {
    slug: "sport",
    name: "Sport",
    moment: "sport",
    mood: "Énergie",
    days: [],
    steps: [
      step("Échauffement", 10),
      step("Séance"),
      step("Étirements", 10),
      step("Protéines / collation"),
      step("Note de ressenti"),
    ],
  },
  {
    slug: "skincare",
    name: "Skincare",
    moment: "skincare",
    mood: "Soin",
    days: [],
    steps: [
      step("Double nettoyage"),
      step("Gommage (hebdo)"),
      step("Masque"),
      step("Sérum"),
      step("Hydratant"),
    ],
  },
  {
    slug: "sunday-reset",
    name: "Sunday Reset",
    moment: "sunday_reset",
    mood: "Renouveau",
    days: [7],
    steps: [
      step("Bilan de la semaine", null, "review"),
      step("Changer les draps"),
      step("Ménage express", null, "chores"),
      step("Préparer les repas", null, "meals"),
      step("Planifier la semaine", null, "planning"),
      step("Intentions", null, "intention"),
    ],
  },
  {
    slug: "reveil-en-douceur",
    name: "Réveil en douceur",
    moment: "matin",
    mood: "Douceur",
    days: [],
    steps: [
      step("Ouvrir les rideaux", 1),
      step("Verre d'eau tiède", 1),
      step("Respirations profondes", 3),
      step("Étirements doux", 5),
    ],
  },
  {
    slug: "sommeil-etoile",
    name: "Sommeil étoilé",
    moment: "soir",
    mood: "Nocturne",
    days: [],
    steps: [
      step("Tisane", 5),
      step("Écrans rangés, lumière tamisée", 5),
      step("Respiration lente", 5),
    ],
  },
];

export function findTemplate(slug: unknown): RoutineTemplate | undefined {
  return TEMPLATES.find((template) => template.slug === slug);
}
