export const LOGIN_PATH = "/connexion";
export const FAREWELL_PATH = "/au-revoir";

/** Accessibles sans compte. Toute autre page exige une session (refus par défaut). */
const PUBLIC_PATHS = [
  LOGIN_PATH,
  "/inscription",
  "/inscription/verification",
  "/inscription/confirmation",
  "/mot-de-passe",
  "/mot-de-passe/nouveau",
  // Lien du changement d'adresse : il s'ouvre souvent dans Safari, hors de l'app installée.
  "/nouvelle-adresse",
  // Après la suppression du compte : plus aucune session.
  "/au-revoir",
  "/confidentialite",
  "/offline",
  // Les robots d'indexation n'ont pas de compte : sans cela, ils seraient redirigés.
  "/robots.txt",
  // Ces routes vérifient elles-mêmes l'auth et répondent 401, pas une redirection.
  "/api/push/subscribe",
  "/api/push/test",
  "/api/export",
  "/api/journal/photos",
  "/api/journal/verrou",
  "/api/inspiration/images",
  "/api/reminders/dispatch",
  // État des rappels pour la surveillance : publique, sans donnée (D37).
  "/api/reminders/health",
];

/**
 * Sans intérêt une fois connectée. « Mot de passe oublié » n'en fait pas partie : on y va aussi
 * depuis le verrou du journal.
 */
const GUEST_PATHS = [LOGIN_PATH, "/inscription", "/inscription/verification"];

export function isPublicPath(pathname: string): boolean {
  if (process.env.NODE_ENV === "development" && pathname.startsWith("/dev/")) return true;
  // Une image vérifie elle-même le compte (401), comme les routes ci-dessus.
  return (
    PUBLIC_PATHS.includes(pathname) ||
    /^\/api\/(journal\/photos|inspiration\/images)\/[^/]+$/.test(pathname)
  );
}

export function isGuestPath(pathname: string): boolean {
  return GUEST_PATHS.includes(pathname);
}

/** Page à rouvrir après la connexion : toujours dans Bloom, sinon l'accueil. */
export function safeNextPath(next: unknown): string {
  const base = "https://bloom.invalid";
  if (typeof next !== "string" || !next.startsWith("/") || !URL.canParse(next, base)) return "/";
  const url = new URL(next, base);
  if (url.origin !== base || url.pathname.startsWith("//") || isPublicPath(url.pathname))
    return "/";
  return url.pathname + url.search;
}
