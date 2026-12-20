import type { Forecast } from "./schemas";

/** Codes météo de l'OMM, tels qu'Open-Meteo les renvoie. */
const SKIES: [codes: number[], words: string][] = [
  [[0, 1], "ciel dégagé"],
  [[2], "quelques nuages"],
  [[3], "ciel couvert"],
  [[45, 48], "brouillard"],
  [[51, 53, 55, 56, 57], "bruine"],
  [[61, 63, 65], "pluie"],
  [[66, 67], "pluie verglaçante"],
  [[71, 73, 75, 77], "neige"],
  [[80, 81, 82], "averses"],
  [[85, 86], "averses de neige"],
  [[95, 96, 97, 99], "orage"],
];

/** « 8° · ciel couvert ». Un code inconnu ne laisse que la température. */
export function describeSky({ temperature, code }: Pick<Forecast, "temperature" | "code">) {
  // `|| 0` : -0,4 s'arrondit à -0.
  const degrees = `${Math.round(temperature) || 0}°`;
  const words = SKIES.find(([codes]) => codes.includes(code))?.[1];
  return words ? `${degrees} · ${words}` : degrees;
}

/** Le ciel à l'instant donné, ou `null` si la prévision ne le couvre pas. */
export function describeEvening(clouds: Forecast["clouds"], at: Date): string | null {
  // Par tranche d'une heure : certains fuseaux sont décalés d'une demi-heure.
  const seconds = at.getTime() / 1000;
  const cover = clouds.find(({ time }) => seconds >= time && seconds < time + 3600)?.cover;
  if (cover === undefined || cover === null) return null;
  if (cover <= 30) return "Ciel dégagé ce soir";
  if (cover < 70) return "Éclaircies ce soir";
  return "Ciel couvert ce soir";
}
