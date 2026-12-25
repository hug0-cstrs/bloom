"use server";

import { refresh } from "next/cache";
import { toFieldErrors, type FormState } from "@/features/auth/logic";
import { isFormState, reauthenticate } from "@/features/auth/reauth";
import { createClient } from "@/lib/supabase/server";
import { closeJournalHere, openJournalHere } from "./lock";
import { JournalLockSchema, OpenJournalSchema } from "./lock-schemas";
import { forgetPasskeys, preparePasskey } from "./passkeys";

/** Le mot de passe est revérifié auprès de Supabase : 10 essais par quart d'heure et par compte. */
async function checkPassword(password: string) {
  const supabase = await createClient();
  const identity = await reauthenticate(supabase, "password", password, 10, "journal");
  if (isFormState(identity)) return { refused: identity };
  await identity.fresh.auth.signOut({ scope: "local" }).catch(() => undefined);
  return { supabase, userId: identity.userId };
}

export async function openJournal(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = OpenJournalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { refused, supabase } = await checkPassword(parsed.data.password);
  if (refused) return refused;
  if (!(await openJournalHere(supabase))) return { error: "Ta session a expiré, reconnecte-toi." };
  refresh();
  return { done: true };
}

/**
 * Mettre le verrou demande aussi le mot de passe : la personne prouve qu'elle saura l'ouvrir.
 * `add` ne change pas le verrou, mais permet d'ajouter cet appareil.
 */
export async function setJournalLock(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = JournalLockSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const { password, lock } = parsed.data;

  const { refused, supabase, userId } = await checkPassword(password);
  if (refused) return refused;
  if (lock === "add") return { done: true, passkey: await preparePasskey(supabase) };

  const { error } = await supabase
    .from("profiles")
    .update({ journal_lock: lock === "on" })
    .eq("id", userId);
  if (error) throw error;
  await closeJournalHere();
  if (lock === "off") await forgetPasskeys(supabase, userId);
  refresh();
  return { done: true, passkey: lock === "on" ? await preparePasskey(supabase) : undefined };
}
