import "server-only";
import { Body, Ecliptic, EclipticGeoMoon, GeoVector, SunPosition } from "astronomy-engine";
import { addLocalDays, atLocalHour, toLocalDate, type LocalDate } from "./dates";
import { EVENING, moonMoment, SIGNS } from "./moon";

/**
 * Les sept astres visibles à l'œil nu, avec leur plus grande vitesse apparente en degrés par jour,
 * arrondie au-dessus : elle dit combien de temps un astre reste forcément dans son signe.
 */
const STARS = [
  ["Soleil", Body.Sun, 1.1],
  ["Lune", Body.Moon, 15.5],
  ["Mercure", Body.Mercury, 2.3],
  ["Vénus", Body.Venus, 1.3],
  ["Mars", Body.Mars, 0.85],
  ["Jupiter", Body.Jupiter, 0.25],
  ["Saturne", Body.Saturn, 0.14],
] as const;

export type StarName = (typeof STARS)[number][0];
type Sign = (typeof SIGNS)[number];

export type StarPosition = {
  name: StarName;
  sign: Sign;
  /** Prochain changement de signe. Une planète rétrograde peut revenir dans le précédent. */
  next: { sign: Sign; date: LocalDate };
  /** Journée où une planète rétrograde repart dans l'autre sens. */
  directOn?: LocalDate;
};

const DAY = 24 * 60 * 60 * 1000;
const HOUR = DAY / 24;
const MINUTE = HOUR / 60;

/** Position des astres dans le zodiaque tropical, vus de la Terre le soir de cette journée (D24). */
export function skyOn(date: LocalDate, timeZone: string): StarPosition[] {
  const evening = (day: LocalDate) => atLocalHour(day, EVENING, timeZone);
  return STARS.map(([name, body, speed]) => {
    // Le même signe que la page Lune, qui regarde une pleine lune à l'instant où elle est pleine.
    const instant = body === Body.Moon ? moonMoment(date, timeZone).instant : evening(date);
    const next = nextSign(body, speed, instant);
    const position: StarPosition = {
      name,
      sign: signAt(body, instant),
      next: { sign: signAt(body, next), date: toLocalDate(next, timeZone) },
    };
    if (isRetrograde(body, instant)) {
      let day = addLocalDays(date, 1);
      while (isRetrograde(body, evening(day))) day = addLocalDays(day, 1);
      position.directOn = day;
    }
    return position;
  });
}

/**
 * Signe du Soleil un jour de naissance. Deux signes si le Soleil en a changé ce jour-là :
 * l'heure seule trancherait, et Bloom ne la demande pas (D72).
 */
export function sunSigns(date: LocalDate, timeZone: string): Sign[] {
  const midnight = (day: LocalDate) => signAt(Body.Sun, atLocalHour(day, 0, timeZone));
  return [...new Set([midnight(date), midnight(addLocalDays(date, 1))])];
}

/** Longitude en degrés, comptée depuis le point où le Soleil se trouve à l'équinoxe de mars. */
function longitude(body: Body, instant: Date): number {
  if (body === Body.Sun) return SunPosition(instant).elon;
  if (body === Body.Moon) return EclipticGeoMoon(instant).lon;
  return Ecliptic(GeoVector(body, instant, true)).elon;
}

const signIndex = (body: Body, instant: Date) =>
  Math.floor(longitude(body, instant) / 30) % SIGNS.length;
const signAt = (body: Body, instant: Date): Sign => SIGNS[signIndex(body, instant)]!;

function isRetrograde(body: Body, instant: Date): boolean {
  const before = longitude(body, new Date(instant.getTime() - HOUR));
  const after = longitude(body, new Date(instant.getTime() + HOUR));
  // De 359° à 1°, on avance de 2°.
  return (after - before + 540) % 360 < 180;
}

/** Instant où l'astre vient de changer de signe, à la minute près. */
function nextSign(body: Body, speed: number, from: Date): Date {
  const sign = signIndex(body, from);
  let time = from.getTime();
  for (;;) {
    const inSign = longitude(body, new Date(time)) % 30;
    // Même à toute allure, il n'atteint pas plus tôt le bord le plus proche.
    const wait = (Math.min(inSign, 30 - inSign) / speed) * DAY;
    time += Math.max(wait, MINUTE);
    if (signIndex(body, new Date(time)) !== sign) return new Date(time);
  }
}
