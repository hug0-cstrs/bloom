import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

/**
 * `retry` : le geste n'est pas refusé, il peut repartir tel quel. `session` : après s'être
 * reconnectée. `later` : dans un moment. Sans lui, le renvoyer ne servirait à rien.
 */
export type ActionResult<T = void> =
  { ok: true; data: T } | { ok: false; error: string; retry?: "session" | "later" };

export type ActionContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
};

/** Erreur dont le message, en français, peut être affiché tel quel à l'utilisatrice. */
export class ActionError extends Error {
  override name = "ActionError";
}

const MESSAGES = {
  invalid: "Ces informations ne sont pas valides. Vérifie-les et réessaie.",
  session: "Ta session a expiré, reconnecte-toi.",
  unexpected: "Ça n'a pas pu être enregistré. Réessaie dans un instant.",
} as const;

/**
 * Squelette de toutes les Server Actions : validation Zod, vérification de
 * l'auth, exécution, puis erreur neutre en français. Une `ActionError` garde
 * son message ; toute autre erreur est masquée et journalisée.
 */
export function authedAction<Schema extends z.ZodType, T>(
  schema: Schema,
  handler: (input: z.output<Schema>, context: ActionContext) => Promise<T>,
): (input: z.input<Schema>) => Promise<ActionResult<T>> {
  return async (input) => {
    try {
      const parsed = await schema.safeParseAsync(input);
      if (!parsed.success) return { ok: false, error: MESSAGES.invalid };

      const supabase = await createClient();
      const { data: auth } = await supabase.auth.getClaims();
      const userId = auth?.claims.sub;
      if (!userId) return { ok: false, error: MESSAGES.session, retry: "session" };

      return { ok: true, data: await handler(parsed.data, { supabase, userId }) };
    } catch (error) {
      // redirect() et notFound() passent par une exception, à laisser à Next.js.
      unstable_rethrow(error);
      if (error instanceof ActionError) return { ok: false, error: error.message };
      logError("Server action failed", error);
      return { ok: false, error: MESSAGES.unexpected, retry: "later" };
    }
  };
}
