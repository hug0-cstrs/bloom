import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions";

export const OFFLINE = "Pas de connexion pour le moment. Réessaie dans un instant.";

/**
 * Attend une Server Action et annonce son échec. À appeler dans la transition d'un
 * `useOptimistic` : sans succès, l'écran revient de lui-même à l'état enregistré.
 */
export async function succeeds(request: Promise<ActionResult<unknown>>): Promise<boolean> {
  const result = await request.catch(() => null);
  if (result?.ok) return true;
  reportFailure(result);
  return false;
}

/** Annonce l'échec d'une Server Action. `null` : elle n'a pas abouti, faute de connexion. */
export function reportFailure(result: { ok: boolean; error?: string } | null) {
  toast.error(result?.error ?? OFFLINE);
}
