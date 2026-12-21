"use server";

import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";
import { authErrorMessage, toFieldErrors, type FormState } from "./logic";
import { isFormState, reauthenticate } from "./reauth";
import { ChangeEmailSchema, ChangePasswordSchema } from "./schemas";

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
