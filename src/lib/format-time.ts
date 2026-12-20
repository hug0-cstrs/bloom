/**
 * « 10 h 30 », « 18 h », à partir d'une heure `HH:MM` ou `HH:MM:SS`.
 * À part de `dates.ts` : les composants du navigateur n'ont pas à charger date-fns.
 */
export function formatTimeFr(time: string): string {
  const [hours = "", minutes = ""] = time.split(":");
  return `${Number(hours)}\u00A0h${minutes === "00" ? "" : `\u00A0${minutes}`}`;
}
