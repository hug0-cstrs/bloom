"use server";

import { createClient as createStatelessClient, type Session } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/env";
import { logError } from "@/lib/log";
import { allowAttempt } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { authErrorMessage, MESSAGES, toFieldErrors, type FormState } from "./logic";
import { ChangeEmailSchema, ChangePasswordSchema } from "./schemas";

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

/**
 * Revérifie le mot de passe en ouvrant une session jetable, sans cookies. Supabase
 * exige une session de moins de 24 h pour changer de mot de passe : celle-ci l'est
 * toujours, alors que l'app installée garde la sienne des semaines.
 */
async function reauthenticate(
  supabase: Server,
  field: string,
  password: string,
): Promise<{ fresh: Fresh; session: Session; email: string } | FormState> {
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return { error: SESSION };
  if (!allowAttempt(`reauth:${userId}`, 5)) return { error: MESSAGES.tooMany };

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user.email) return { error: SESSION };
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
  return { fresh, session: signIn.session, email };
}

const isFormState = (value: object): value is FormState => !("fresh" in value);

export async function changePassword(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = ChangePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const { current, password } = parsed.data;

  const supabase = await createClient();
  const identity = await reauthenticate(supabase, "current", current);
  if (isFormState(identity)) return identity;
  const { fresh, session } = identity;

  const { error } = await fresh.auth.updateUser({ password, current_password: current });
  if (error) {
    await fresh.auth.signOut({ scope: "local" }).catch(() => undefined);
    if (error.code === "same_password") {
      return { fieldErrors: { password: "Choisis un mot de passe différent de l'actuel." } };
    }
    if (error.code === "weak_password") {
      return { fieldErrors: { password: "Ce mot de passe est trop facile à deviner." } };
    }
    return { error: authErrorMessage(error) };
  }

  // Supabase ferme alors toutes les sessions sauf la neuve : cet appareil la reprend.
  const { error: sessionError } = await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  if (sessionError) {
    logError("Session handover failed", sessionError);
    return { done: true, signedOut: true };
  }
  // Et si Supabase ne l'a pas fait, seule cette session reste ouverte.
  const { error: signOutError } = await supabase.auth.signOut({ scope: "others" });
  if (signOutError) logError("Other sessions sign-out failed", signOutError);
  return { done: true };
}

/**
 * Supabase envoie un lien à l'ancienne et à la nouvelle adresse (`double_confirm_changes`).
 * L'adresse ne change qu'une fois les deux liens ouverts (`/nouvelle-adresse`).
 */
export async function changeEmail(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = ChangeEmailSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const { email: next, password } = parsed.data;

  const supabase = await createClient();
  const identity = await reauthenticate(supabase, "password", password);
  if (isFormState(identity)) return identity;
  await identity.fresh.auth.signOut({ scope: "local" }).catch(() => undefined);
  if (next === identity.email.toLowerCase()) {
    return { fieldErrors: { email: "C'est déjà ton adresse." } };
  }

  const { error } = await supabase.auth.updateUser({ email: next });
  if (error?.code === "email_exists") {
    return {
      fieldErrors: { email: "Cette adresse ne peut pas être utilisée. Choisis-en une autre." },
    };
  }
  if (error) return { error: authErrorMessage(error) };
  return { done: true, email: next };
}
