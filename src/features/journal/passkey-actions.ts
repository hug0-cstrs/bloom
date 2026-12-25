"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { ActionError, authedAction } from "@/lib/actions";
import { openJournalHere } from "./lock";
import { NewPasskeySchema, PasskeyAnswerSchema, PasskeyIdSchema } from "./passkey-schemas";
import { askPasskey, checkPasskey, rememberDevice, savePasskey } from "./passkeys";

/** Prouvé par la demande signée, que le serveur ne donne qu'après le mot de passe. */
export const addPasskey = authedAction(NewPasskeySchema, async (answer, { supabase }) => {
  await savePasskey(supabase, answer);
  refresh();
});

/** L'appareil avait déjà sa clé, mais Bloom ne le savait plus. N'ouvre rien. */
export const recallPasskey = authedAction(z.object({}), async () => {
  await rememberDevice();
  refresh();
});

export const requestPasskey = authedAction(z.object({}), (_, { supabase }) => askPasskey(supabase));

export const openWithPasskey = authedAction(PasskeyAnswerSchema, async (answer, { supabase }) => {
  await checkPasskey(supabase, answer);
  if (!(await openJournalHere(supabase))) {
    throw new ActionError("Ta session a expiré, reconnecte-toi.");
  }
  refresh();
});

/** Sans mot de passe : retirer un appareil ne fait que fermer une porte. */
export const removePasskey = authedAction(PasskeyIdSchema, async ({ id }, { supabase, userId }) => {
  const { error } = await supabase
    .from("journal_passkeys")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw error;
  refresh();
});
