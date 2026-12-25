import {
  addLocalDays,
  atLocalHour,
  DEFAULT_TIMEZONE,
  isTimeZone,
  localHour,
  todayLocal,
} from "./dates";
import { toThemeId, type ThemeId } from "./themes";

/** Nuit automatique : de 21 h à 6 h, heure locale. */
const NIGHT_STARTS = 21;
const NIGHT_ENDS = 6;

export type ThemeChoice = {
  /** Thème choisi ; avec la nuit automatique, celui de la journée. */
  theme: ThemeId;
  autoNight: boolean;
  timeZone: string;
};

/** Choix gardé dans `profiles`. */
export function toThemeChoice(
  profile: { theme: string; auto_night: boolean; timezone: string } | null | undefined,
): ThemeChoice {
  return {
    theme: toThemeId(profile?.theme),
    autoNight: profile?.auto_night ?? false,
    timeZone: profile?.timezone ?? DEFAULT_TIMEZONE,
  };
}

export function isNight(now: Date, timeZone: string): boolean {
  const hour = localHour(now, timeZone);
  return hour >= NIGHT_STARTS || hour < NIGHT_ENDS;
}

/** Thème à montrer à cet instant. */
export function themeAt({ theme, autoNight, timeZone }: ThemeChoice, now: Date): ThemeId {
  return autoNight && isNight(now, timeZone) ? "nuit-etoilee" : theme;
}

/** Prochain passage de la journée à la nuit, ou de la nuit à la journée. */
export function nextThemeChange(now: Date, timeZone: string): Date {
  const today = todayLocal(timeZone, now);
  const morning = atLocalHour(today, NIGHT_ENDS, timeZone);
  if (now < morning) return morning;
  const evening = atLocalHour(today, NIGHT_STARTS, timeZone);
  return now < evening ? evening : atLocalHour(addLocalDays(today, 1), NIGHT_ENDS, timeZone);
}

/**
 * Copie du choix gardée dans le cookie : le thème seul, suivi du fuseau quand la nuit
 * automatique en a besoin.
 */
export function serializeChoice({ theme, autoNight, timeZone }: ThemeChoice): string {
  return autoNight ? `${theme}|${timeZone}` : theme;
}

export function parseChoice(value: string | undefined): ThemeChoice {
  const [theme, timeZone] = value?.split("|") ?? [];
  const autoNight = timeZone !== undefined && isTimeZone(timeZone);
  return { theme: toThemeId(theme), autoNight, timeZone: autoNight ? timeZone : DEFAULT_TIMEZONE };
}
