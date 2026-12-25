"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { ActionResult } from "@/lib/actions";
import { safeNextPath } from "@/lib/auth/paths";
import { logError } from "@/lib/log";
import { allowAttempt, clientIp } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { seedDefaults } from "@/features/routines/seed";
import { toThemeChoice } from "@/lib/theme-choice";
import { setDeviceChoice } from "@/lib/theme-cookie";
import { authErrorMessage, MESSAGES, toFieldErrors, type FormState } from "./logic";
import { clearPendingEmail, getPendingEmail, setPendingEmail } from "./pending-email";
import {
  EmailSchema,
  NewPasswordSchema,
  PRIVACY_VERSION,
  SignInSchema,
  SignUpSchema,
  TokenSchema,
} from "./schemas";

export async function signIn(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = SignInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const { email, password, suite } = parsed.data;
  const ip = clientIp(await headers());
  if (
    !(await allowAttempt(`sign-in:${ip}`, 30)) ||
    !(await allowAttempt(`sign-in:${ip}:${email}`, 10))
  ) {
    return { error: MESSAGES.tooMany };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  // Supabase ne renvoie ce code qu'avec le bon mot de passe : il ne révèle rien à un tiers.
  if (error?.code === "email_not_confirmed") {
    await setPendingEmail(email);
    redirect("/inscription/verification");
  }
  if (error) return { error: authErrorMessage(error) };

  const { data: profile } = await supabase
    .from("profiles")
    .select("theme, auto_night, timezone, defaults_seeded_at")
    .maybeSingle();
  if (profile) await setDeviceChoice(toThemeChoice(profile));
  if (profile && !profile.defaults_seeded_at) await seedDefaults(supabase);
  redirect(safeNextPath(suite));
}

export async function signUp(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = SignUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const { email, password, displayName, invitationCode } = parsed.data;
  if (!(await allowFromIp("sign-up", 10))) return { error: MESSAGES.tooMany };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: displayName,
        invitation_code: invitationCode,
        privacy_version: PRIVACY_VERSION,
      },
    },
  });
  if (error) {
    if (error.code === "weak_password") {
      return { fieldErrors: { password: "Ce mot de passe est trop facile à deviner." } };
    }
    return { error: authErrorMessage(error) };
  }
  // Sans identité : l'e-mail a déjà un compte, et Supabase n'a rien envoyé.
  if (!data.user?.identities?.length) return { error: MESSAGES.invitation };

  await setPendingEmail(email);
  redirect("/inscription/verification");
}

export async function resendConfirmation(): Promise<FormState> {
  if (!(await allowFromIp("e-mail", 5))) return { error: MESSAGES.tooMany };
  const email = await getPendingEmail();
  if (email) {
    const supabase = await createClient();
    sendInBackground("Confirmation resend failed", () =>
      supabase.auth.resend({ type: "signup", email }),
    );
  }
  return { done: true };
}

export async function confirmEmail(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = TokenSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: MESSAGES.link };
  if (!(await allowFromIp("link", 20))) return { error: MESSAGES.tooMany };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: parsed.data.token });
  if (error) return { error: authErrorMessage(error) };
  await seedDefaults(supabase);

  await clearPendingEmail();
  redirect("/");
}

/** Un des deux liens du changement d'adresse : l'ancienne et la nouvelle boîte en reçoivent un. */
export async function confirmEmailChange(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = TokenSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: MESSAGES.link };
  if (!(await allowFromIp("link", 20))) return { error: MESSAGES.tooMany };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    type: "email_change",
    token_hash: parsed.data.token,
  });
  if (error) return { error: authErrorMessage(error) };
  // Supabase ne rend une session qu'au second lien, quand l'adresse change vraiment.
  return { done: true, waiting: !data.session };
}

export async function requestPasswordReset(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = EmailSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  if (!(await allowFromIp("e-mail", 5))) return { error: MESSAGES.tooMany };

  const supabase = await createClient();
  sendInBackground("Password reset failed", () =>
    supabase.auth.resetPasswordForEmail(parsed.data.email),
  );
  return { done: true };
}

export async function resetPassword(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = NewPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors = toFieldErrors(parsed.error);
    return fieldErrors.token ? { error: MESSAGES.link } : { fieldErrors };
  }
  if (!(await allowFromIp("link", 20))) return { error: MESSAGES.tooMany };

  const supabase = await createClient();
  const { error: linkError } = await supabase.auth.verifyOtp({
    type: "recovery",
    token_hash: parsed.data.token,
  });
  if (linkError) return { error: authErrorMessage(linkError) };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  // Ferme toutes les sessions : celle du lien, et celles qu'une autre personne aurait ouvertes.
  const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
  if (signOutError) logError("Global sign-out failed", signOutError);
  // Reprendre son ancien mot de passe donne le résultat voulu.
  if (error && error.code !== "same_password") {
    logError("Password update failed", error);
    return { error: MESSAGES.link };
  }
  return { done: true };
}

const SignOutSchema = z.object({ pushEndpoint: z.string().max(2048).optional() });

/**
 * Ferme la session de cet appareil et arrête ses notifications. Réussit aussi quand
 * la session a déjà expiré : l'appareil doit pouvoir être vidé dans tous les cas.
 */
export async function signOut(input: z.input<typeof SignOutSchema>): Promise<ActionResult> {
  const parsed = SignOutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: MESSAGES.unexpected };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (auth?.claims.sub && parsed.data.pushEndpoint) {
    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", parsed.data.pushEndpoint);
    if (error) logError("Push cleanup failed", error);
  }
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    logError("Sign-out failed", error);
    return { ok: false, error: MESSAGES.unexpected };
  }
  return { ok: true, data: undefined };
}

async function allowFromIp(action: string, max: number): Promise<boolean> {
  return await allowAttempt(`${action}:${clientIp(await headers())}`, max);
}

/**
 * Envoie après la réponse. Le résultat et le temps de réponse sont donc les mêmes,
 * que l'adresse ait un compte ou non.
 */
function sendInBackground(context: string, send: () => Promise<{ error: unknown }>) {
  after(async () => {
    const { error } = await send();
    if (error) logError(context, error);
  });
}
