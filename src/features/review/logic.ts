import { MOODS, type MoodId } from "@/features/checkins/moods";
import { keptHabits, type FlowerWeek } from "@/features/garden/logic";
import {
  ENERGY_LABELS,
  energySummary,
  formatSleep,
  plural,
  sleepSummary,
  type Checkin,
} from "@/features/tracking/logic";
import { periodOf, type Period } from "@/features/tracking/period";
import { isLocalDate, isoDow, weekDays, WEEKDAYS, type LocalDate } from "@/lib/dates";
import { fr } from "@/lib/typography";

/** Une adresse inconnue, invalide ou dans le futur retombe sur la semaine en cours. */
export function readWeek(semaine: string | string[] | undefined, today: LocalDate): Period {
  const asked = typeof semaine === "string" && isLocalDate(semaine) ? semaine : today;
  return periodOf("semaine", asked > today ? today : asked, today);
}

/** Adresse du bilan de la semaine de `date`. La semaine en cours garde l'adresse nue. */
export function weekHref(date: LocalDate, today: LocalDate): string {
  const monday = weekDays(date)[0]!;
  return monday === weekDays(today)[0] ? "/bilan" : `/bilan?semaine=${monday}`;
}

export type ReviewDay = Checkin & { date: LocalDate; mood: MoodId | null };
type Figure = { name: string; value: string; detail: string };

/** Le bilan sans le journal : ce que l'écran montre, et tout ce que l'image peut contenir. */
export type WeekSummary = {
  monday: LocalDate;
  label: string;
  title: string;
  /** « Lun », « Mar »… */
  days: string[];
  mood: string | null;
  figures: Figure[];
};

/**
 * Le ciel de la semaine. Une moyenne entre un orage et un arc-en-ciel ne voudrait rien dire : on
 * donne la météo la plus fréquente, si une seule se détache.
 */
export function moodLine(moods: (MoodId | null)[]): string | null {
  const counts = new Map<MoodId, number>();
  for (const mood of moods) if (mood) counts.set(mood, (counts.get(mood) ?? 0) + 1);
  const [first, second] = [...counts].sort(([, a], [, b]) => b - a);
  if (!first) return null;
  if (!second) return MOODS[first[0]].label;
  return first[1] > second[1]
    ? `Le plus souvent : ${MOODS[first[0]].label.toLowerCase()}`
    : "Un ciel changeant";
}

export function summarize(period: Period, garden: FlowerWeek, days: ReviewDay[]): WeekSummary {
  const checkins = Object.fromEntries(days.map((day) => [day.date, day]));
  const energy = energySummary(period, checkins);
  const sleep = sleepSummary(period, checkins);
  const figures: Figure[] = [];
  if (energy.average !== null) {
    figures.push({
      name: "Énergie",
      value: `${String(energy.average).replace(".", ",")} sur 5`,
      detail: ENERGY_LABELS[Math.round(energy.average)]!,
    });
  }
  if (sleep.average !== null) {
    figures.push({
      name: "Sommeil",
      value: formatSleep(sleep.average),
      detail: sleep.nights > 1 ? `en moyenne, sur ${plural(sleep.nights, "nuit")}` : "sur 1 nuit",
    });
  }
  return {
    monday: period.days[0]!,
    label: period.label,
    title: fr(garden.met > 0 ? keptHabits(garden) : "Une semaine à ton rythme"),
    days: period.days.map((day) => {
      const name = WEEKDAYS[isoDow(day) - 1]!.name.slice(0, 3);
      return name.charAt(0).toUpperCase() + name.slice(1);
    }),
    mood: moodLine(period.days.map((day) => checkins[day]?.mood ?? null)),
    figures: figures.map(({ name, value, detail }) => ({
      name,
      value: fr(value),
      detail: fr(detail),
    })),
  };
}

/** Les fleurs se montrent dès qu'une habitude a compté. */
export const hasGarden = ({ met, blooms }: FlowerWeek) => met > 0 || blooms > 0;

/** Rien de noté cette semaine-là, hors journal. */
export const isQuiet = (garden: FlowerWeek, { mood, figures }: WeekSummary) =>
  !hasGarden(garden) && mood === null && figures.length === 0;
