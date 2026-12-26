import { formatDayMonthFr, type LocalDate } from "@/lib/dates";

export const KINDS = ["jambes", "haut", "complet", "cardio", "etirements", "autre"] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABELS: Record<Kind, string> = {
  jambes: "Jambes",
  haut: "Haut du corps",
  complet: "Corps entier",
  cardio: "Cardio",
  etirements: "Étirements",
  autre: "Autre",
};

export const toKind = (value: string): Kind => KINDS.find((kind) => kind === value) ?? "autre";

/** Ressenti, de 1 à 5. S'accorde avec « séance ». */
export const FEELINGS = ["Rude", "Exigeante", "Juste bien", "Légère", "Pleine d'élan"] as const;

export const MAX_EXERCISES = 30;
export const MAX_EXERCISE_NAME = 80;
export const MAX_NOTE = 500;
export const MAX_MINUTES = 600;
export const MAX_SETS = 99;
export const MAX_REPS = 999;
export const MAX_WEIGHT = 999.99;
/** Une année mal tapée ne crée pas une séance au Moyen Âge. */
export const FIRST_DAY: LocalDate = "2000-01-01";

/** Des séries identiques d'un même exercice. Poids du corps : pas de charge. */
export type Exercise = {
  exercise: string;
  sets: number;
  reps: number | null;
  weight: number | null;
};

export type Workout = {
  id: string;
  date: LocalDate;
  kind: Kind;
  minutes: number | null;
  feeling: number | null;
  note: string;
  exercises: Exercise[];
};

/** La dernière fois qu'un exercice a été fait, et pendant quelle séance. */
export type LastTime = Exercise & { workout: string; date: LocalDate };

const NBSP = "\u00a0";
const kilos = (weight: number) => `${String(weight).replace(".", ",")}${NBSP}kg`;

/** « 3 × 10 à 40 kg », « 3 × 10 », « 2 séries à 20 kg » */
export function exerciseDetail({ sets, reps, weight }: Omit<Exercise, "exercise">): string {
  const effort =
    reps === null ? `${sets}${NBSP}série${sets > 1 ? "s" : ""}` : `${sets}${NBSP}×${NBSP}${reps}`;
  return weight === null ? effort : `${effort} à ${kilos(weight)}`;
}

/** « 45 min · Juste bien » ; vide quand rien n'est noté. */
export function workoutDetail({ minutes, feeling }: Pick<Workout, "minutes" | "feeling">): string {
  return [minutes && `${minutes}${NBSP}min`, feeling && FEELINGS[feeling - 1]]
    .filter(Boolean)
    .join(" · ");
}

const nameKey = (name: string) => name.trim().toLocaleLowerCase("fr");

/** La dernière fois, avant la séance en cours d'écriture. */
export function findLast(
  history: LastTime[],
  name: string,
  { workout, date }: { workout: string; date: LocalDate },
): LastTime | null {
  const key = nameKey(name);
  if (!key) return null;
  const last = history.find((item) => nameKey(item.exercise) === key);
  return last && last.workout !== workout && last.date <= date ? last : null;
}

/** « Dernière fois, le 14 avril : 3 × 10 à 40 kg » */
export const lastTimeText = (last: LastTime) =>
  `Dernière fois, le ${formatDayMonthFr(last.date)}${NBSP}: ${exerciseDetail(last)}`;

/** Un exercice en cours de saisie : ses nombres restent du texte jusqu'à l'enregistrement. */
export type DraftExercise = { key: string } & Record<
  "exercise" | "sets" | "reps" | "weight",
  string
>;

const text = (value: number | null) => (value === null ? "" : String(value).replace(".", ","));

export const toDraft = (item: Exercise, key: string): DraftExercise => ({
  key,
  exercise: item.exercise,
  sets: text(item.sets),
  reps: text(item.reps),
  weight: text(item.weight),
});

/** Entier de 1 à `max`. Vide : `null` ; illisible : `undefined`. */
export function readWhole(value: string, max: number): number | null | undefined {
  if (!value.trim()) return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= max ? number : undefined;
}

/** Kilos, au centième, avec une virgule ou un point. Vide ou zéro : `null`. */
export function readWeight(value: string): number | null | undefined {
  const trimmed = value.trim().replace(",", ".");
  if (!trimmed) return null;
  return /^\d{1,3}(\.\d{1,2})?$/.test(trimmed) ? Number(trimmed) || null : undefined;
}

/** Les exercices saisis, sans les lignes laissées vides, ou ce qui empêche d'enregistrer. */
export function readExercises(drafts: DraftExercise[]): Exercise[] | { problem: string } {
  const exercises: Exercise[] = [];
  for (const draft of drafts) {
    if (![draft.exercise, draft.sets, draft.reps, draft.weight].some((value) => value.trim())) {
      continue;
    }
    const exercise = draft.exercise.trim();
    if (!exercise) return { problem: "Donne un nom à chaque exercice." };
    const sets = readWhole(draft.sets, MAX_SETS);
    const reps = readWhole(draft.reps, MAX_REPS);
    const weight = readWeight(draft.weight);
    if (sets === undefined || reps === undefined || weight === undefined) {
      return { problem: `Vérifie les nombres de «${NBSP}${exercise}${NBSP}».` };
    }
    exercises.push({ exercise, sets: sets ?? 1, reps, weight });
  }
  return exercises;
}
