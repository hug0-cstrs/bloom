import "server-only";

/**
 * Journalise une erreur serveur sans donnée personnelle : nom et code seulement.
 * Le message de Postgres ou d'un service push peut contenir un e-mail ou un texte saisi.
 */
export function logError(context: string, error: unknown): void {
  const isObject = typeof error === "object" && error !== null;
  console.error(`[Bloom] ${context}`, {
    name: error instanceof Error ? error.name : typeof error,
    code: isObject && "code" in error ? String(error.code) : undefined,
    status: isObject && "statusCode" in error ? Number(error.statusCode) : undefined,
  });
}
