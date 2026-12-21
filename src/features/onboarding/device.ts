/**
 * Onboarding : ce que l'appareil sait de lui-même. Les marqueurs vivent dans le
 * `localStorage` de l'appareil (les permissions push sont par appareil) et partent
 * avec `clearLocalData()` à la déconnexion.
 */

export const STORAGE = {
  installDismissedAt: "bloom:install-dismissed-at",
  remindersIntroSeen: "bloom:reminders-intro-seen",
  remindersCardDismissed: "bloom:reminders-card-dismissed",
} as const;

/** « Passer » cache le guide d'installation 3 jours (D32). */
export const INSTALL_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

/** Où se trouve « Sur l'écran d'accueil » : il a changé de place avec Safari 26. */
export type InstallFlavor = "safari-26" | "safari" | "other";

/**
 * Safari 26 fige la version d'iOS du user agent (18_x) : seul le jeton `Version/`
 * dit la vraie version. Chrome, Firefox et Edge sur iPhone ont Partager dans leur barre d'adresse.
 */
export function installFlavor(userAgent: string): InstallFlavor {
  if (/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent)) return "other";
  const version = Number(/Version\/(\d+)/.exec(userAgent)?.[1]);
  return version >= 26 ? "safari-26" : "safari";
}

export type InstallStep = { title: string; detail: string };

export const INSTALL_STEPS: Record<
  InstallFlavor,
  readonly [InstallStep, InstallStep, InstallStep]
> = {
  "safari-26": [
    { title: "Touche « ⋯ » puis Partager", detail: "À côté de la barre d'adresse" },
    {
      title: "Choisis « Sur l'écran d'accueil »",
      detail: "Laisse « Ouvrir comme app web » activé",
    },
    {
      title: "Ouvre Bloom depuis ton écran d'accueil",
      detail: "En plein écran, sans barre d'adresse",
    },
  ],
  safari: [
    { title: "Touche le bouton Partager", detail: "En bas de ton navigateur Safari" },
    { title: "Choisis « Sur l'écran d'accueil »", detail: "Fais défiler le menu et valide" },
    {
      title: "Ouvre Bloom depuis ton écran d'accueil",
      detail: "En plein écran, sans barre d'adresse",
    },
  ],
  other: [
    { title: "Touche le bouton Partager", detail: "Dans la barre d'adresse de ton navigateur" },
    { title: "Choisis « Sur l'écran d'accueil »", detail: "Fais défiler le menu et valide" },
    {
      title: "Ouvre Bloom depuis ton écran d'accueil",
      detail: "En plein écran, sans barre d'adresse",
    },
  ],
};

/**
 * Pages où le guide ne s'impose pas : un lien reçu par e-mail s'ouvre dans Safari
 * (nouveau mot de passe, confirmation) et doit aboutir sans détour.
 */
const QUIET_PATHS =
  /^\/(mot-de-passe|nouvelle-adresse|au-revoir|inscription\/|confidentialite|offline|dev\/)/;

export function installGuideAllowed(pathname: string): boolean {
  return !QUIET_PATHS.test(pathname);
}

/** Le guide revient 3 jours après « Passer » ; une date illisible ne le bloque pas. */
export function installSnoozed(dismissedAt: string | null, now = Date.now()): boolean {
  const time = Number(dismissedAt);
  return Number.isFinite(time) && time > 0 && now - time < INSTALL_SNOOZE_MS;
}

/** Lecture et écriture tolérantes : un stockage plein ou interdit ne casse jamais l'écran. */
export function readFlag(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeFlag(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Navigation privée ou stockage plein : l'écran reviendra, rien de plus.
  }
}

export function clearFlag(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}
