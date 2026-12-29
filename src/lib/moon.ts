import "server-only";
import { Body, EclipticGeoMoon, Illumination, MoonPhase, SearchMoonPhase } from "astronomy-engine";
import { addLocalDays, atLocalHour, toLocalDate, type LocalDate } from "./dates";

/** Dans l'ordre du cycle : une phase principale, puis celle qui la sépare de la suivante. */
const PHASES = [
  ["new", "Nouvelle lune"],
  ["waxing-crescent", "Premier croissant"],
  ["first-quarter", "Premier quartier"],
  ["waxing-gibbous", "Gibbeuse croissante"],
  ["full", "Pleine lune"],
  ["waning-gibbous", "Gibbeuse décroissante"],
  ["last-quarter", "Dernier quartier"],
  ["waning-crescent", "Dernier croissant"],
] as const;

export type MoonPhaseId = (typeof PHASES)[number][0];

/** Dans l'ordre du zodiaque, 30 degrés chacun. */
export const SIGNS = [
  "Bélier",
  "Taureau",
  "Gémeaux",
  "Cancer",
  "Lion",
  "Vierge",
  "Balance",
  "Scorpion",
  "Sagittaire",
  "Capricorne",
  "Verseau",
  "Poissons",
] as const;

export type MoonDay = {
  phase: MoonPhaseId;
  name: string;
  /** Part éclairée du disque, de 0 à 1. */
  illumination: number;
  /** La lune grandit : c'est sa droite qui est éclairée, vue de l'hémisphère nord. */
  waxing: boolean;
  /** Signe du zodiaque tropical, par exemple « Taureau ». */
  sign: string;
};

/** Heure à laquelle on regarde la lune « ce soir ». */
export const EVENING = 21;
const QUARTER = 90;

/**
 * La lune d'une journée. Comme dans un almanach, les quatre phases principales ne durent
 * qu'un jour : celui où elles ont lieu dans le fuseau donné.
 */
export function moonOn(date: LocalDate, timeZone: string): MoonDay {
  const { phase, name, instant } = moonMoment(date, timeZone);
  return {
    phase,
    name,
    illumination: Illumination(Body.Moon, instant).phase_fraction,
    waxing: MoonPhase(instant) < 180,
    sign: SIGNS[Math.floor(EclipticGeoMoon(instant).lon / 30) % SIGNS.length]!,
  };
}

/** Phase d'une journée, et l'instant où l'on regarde cette lune. */
export function moonMoment(date: LocalDate, timeZone: string) {
  const start = atLocalHour(date, 0, timeZone);
  const quarter = quarterAt(atLocalHour(addLocalDays(date, 1), 0, timeZone));
  const isPrincipal = quarterAt(start) !== quarter;
  const [phase, name] = PHASES[isPrincipal ? quarter * 2 : quarter * 2 + 1]!;

  // « Pleine lune en Vierge » se dit du signe au moment exact, même s'il change avant le soir.
  const instant = isPrincipal
    ? searchPhase(quarter * QUARTER, start)
    : atLocalHour(date, EVENING, timeZone);
  return { phase, name, instant };
}

/** Journée de la prochaine nouvelle ou pleine lune, `date` comprise. */
export function nextMoon(phase: "new" | "full", date: LocalDate, timeZone: string): LocalDate {
  const instant = searchPhase(phase === "new" ? 0 : 180, atLocalHour(date, 0, timeZone));
  return toLocalDate(instant, timeZone);
}

/** Prochain instant où la lune atteint cet angle avec le soleil. */
function searchPhase(angle: number, from: Date): Date {
  // Une lunaison dure moins de 30 jours : la recherche aboutit toujours.
  const event = SearchMoonPhase(angle, from, 40);
  if (!event) throw new Error("Moon phase not found");
  return event.date;
}

/** Quart du cycle, de 0 (après la nouvelle lune) à 3 (après le dernier quartier). */
function quarterAt(instant: Date): number {
  return Math.floor(MoonPhase(instant) / QUARTER) % 4;
}
