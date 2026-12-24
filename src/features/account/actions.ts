"use server";

import { redirect } from "next/navigation";
import { isFormState, reauthenticate } from "@/features/auth/reauth";
import { removeAccountPhotos } from "@/features/journal/photo-store";
import { MESSAGES, toFieldErrors, type FormState } from "@/features/auth/logic";
import { DeleteAccountSchema } from "@/features/auth/schemas";
import { logError } from "@/lib/log";
import { FAREWELL_PATH } from "@/lib/auth/paths";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Supprime le compte connecté et tout ce qu'il contient (D34).
 *
 * Seul usage de la clé secrète dans un parcours de l'utilisatrice : Supabase ne
 * laisse pas un compte se supprimer lui-même. Garde-fous : mot de passe revérifié
 * sur une session jetable (3 essais par quart d'heure), mot à recopier, et
 * l'identifiant supprimé vient toujours de la session revérifiée, jamais du formulaire.
 * Les photos du journal partent d'abord, comme le demande la doc de Supabase : aucun fichier ne
 * reste sans compte. La base efface ensuite chaque table en cascade (account_deletion.test.sql).
 */
export async function deleteAccount(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = DeleteAccountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const supabase = await createClient();
  const identity = await reauthenticate(supabase, "password", parsed.data.password, 3);
  if (isFormState(identity)) return identity;
  await identity.fresh.auth.signOut({ scope: "local" }).catch(() => undefined);

  let error: unknown;
  try {
    const admin = createAdminClient();
    await removeAccountPhotos(admin, identity.userId);
    ({ error } = await admin.auth.admin.deleteUser(identity.userId));
  } catch (thrown) {
    error = thrown; // Clé secrète absente ou serveur injoignable.
  }
  if (error) {
    logError("Account deletion failed", error);
    return { error: MESSAGES.unexpected };
  }

  // Le compte n'existe plus : cet appareil perd ses cookies de session. La redirection
  // part du serveur : sans session, rafraîchir le profil mènerait à la connexion.
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  redirect(FAREWELL_PATH);
}
