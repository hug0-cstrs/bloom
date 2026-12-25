import "server-only";
import { createClient as createStatelessClient, type Session } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/env";
import { allowAttempt } from "@/lib/rate-limit";
import type { createClient } from "@/lib/supabase/server";
import { authErrorMessage, MESSAGES, type FormState } from "./logic";

const SESSION = "Ta session a expiré, reconnecte-toi.";
const WRONG_PASSWORD = "Ce mot de passe n'est pas le bon.";

type Server = Awaited<ReturnType<typeof createClient>>;

/** Client sans cookies ni stockage : sa session ne vit que le temps de l'action. */
function statelessClient() {
  const { url, publishableKey } = getSupabaseEnv();
  return createStatelessClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
type Fresh = ReturnType<typeof statelessClient>;

export type Identity = { fresh: Fresh; session: Session; email: string; userId: string };

/**
 * Revérifie le mot de passe en ouvrant une session jetable, sans cookies. Supabase
 * exige une session de moins de 24 h pour changer de mot de passe : celle-ci l'est
 * toujours, alors que l'app installée garde la sienne des semaines.
 * `max` essais par quart d'heure et par compte, tous gestes sensibles confondus. Le verrou du
 * journal a son propre `counter` : l'ouvrir souvent ne bloque pas les autres gestes.
 */
export async function reauthenticate(
  supabase: Server,
  field: string,
  password: string,
  max = 5,
  counter = "reauth",
): Promise<Identity | FormState> {
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { error: SESSION };
  if (!(await allowAttempt(`${counter}:${userId}`, max))) return { error: MESSAGES.tooMany };

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user.email || data.user.id !== userId) return { error: SESSION };
  const email = data.user.email;

  const fresh = statelessClient();
  const { data: signIn, error: signInError } = await fresh.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError?.code === "invalid_credentials") {
    return { fieldErrors: { [field]: WRONG_PASSWORD } };
  }
  if (signInError) return { error: authErrorMessage(signInError) };
  // Même compte des deux côtés : la session jetable ne peut viser personne d'autre.
  if (signIn.user.id !== userId) {
    await fresh.auth.signOut({ scope: "local" }).catch(() => undefined);
    return { error: SESSION };
  }
  return { fresh, session: signIn.session, email, userId };
}

export const isFormState = (value: object): value is FormState => !("fresh" in value);
