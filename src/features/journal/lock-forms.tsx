"use client";

import { cn } from "cn";
import Link from "next/link";
import { useState } from "react";
import {
  AuthForm,
  FormError,
  PasswordField,
  SheetSuccess,
  SubmitButton,
  useAuthForm,
} from "@/features/auth/form-kit";
import type { FormState } from "@/features/auth/logic";
import { openJournal, setJournalLock } from "./lock-actions";
import { markOpen } from "./lock-store";
import { AWAY_MINUTES } from "./lock-time";

/** Lu par les gestionnaires de mots de passe : ils proposent alors la bonne entrée. */
function AccountEmail({ email }: { email: string }) {
  return (
    <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
  );
}

async function openHere(previous: FormState, formData: FormData): Promise<FormState> {
  const state = await openJournal(previous, formData);
  if (state.done) {
    markOpen();
    // Le formulaire disparaît : la lecture reprend au début du contenu.
    document.getElementById("contenu")?.focus({ preventScroll: true });
  }
  return state;
}

export function OpenJournalForm({ email }: { email: string }) {
  const { state, pending, onSubmit } = useAuthForm(openHere);
  return (
    <AuthForm state={state} onSubmit={onSubmit}>
      <AccountEmail email={email} />
      <PasswordField
        label="Mot de passe"
        name="password"
        autoComplete="current-password"
        enterKeyHint="go"
        error={state.fieldErrors?.password}
      />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending}>Ouvrir mon journal</SubmitButton>
      <Link
        href="/mot-de-passe"
        className={cn(
          "mx-auto block w-fit py-3 text-sm font-semibold text-muted-foreground",
          "underline-offset-4 hover:underline",
        )}
      >
        Mot de passe oublié ?
      </Link>
    </AuthForm>
  );
}

/** Dans une feuille du profil, démontée à la fermeture : `enabled` est celui de l'ouverture. */
export function JournalLockForm({ enabled, email }: { enabled: boolean; email: string }) {
  const [locking] = useState(!enabled);
  const { state, pending, onSubmit } = useAuthForm(setJournalLock);

  if (state.done) {
    return (
      <SheetSuccess>
        {locking
          ? "Ton journal est fermé. Ton mot de passe l'ouvrira."
          : "Ton journal s'ouvre de nouveau directement."}
      </SheetSuccess>
    );
  }

  return (
    <AuthForm state={state} onSubmit={onSubmit}>
      <AccountEmail email={email} />
      <input type="hidden" name="lock" value={locking ? "on" : "off"} />
      <p className="text-muted-foreground">
        {locking
          ? "Si quelqu'un prend ton téléphone, ton journal reste fermé. Ton mot de passe l'ouvre."
          : `Ton journal se referme après ${AWAY_MINUTES} minutes hors de Bloom. Écris ton mot de passe pour retirer le verrou.`}
      </p>
      {locking && (
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>Il se referme après {AWAY_MINUTES} minutes hors de Bloom.</li>
          <li>Tes pages, tes photos et l&apos;export de tes données sont protégés.</li>
          <li>Ton humeur et ton suivi restent visibles ailleurs dans Bloom.</li>
        </ul>
      )}
      <PasswordField
        label="Mot de passe"
        name="password"
        autoComplete="current-password"
        hint="Celui de ton compte."
        error={state.fieldErrors?.password}
      />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending}>
        {locking ? "Mettre le verrou" : "Retirer le verrou"}
      </SubmitButton>
    </AuthForm>
  );
}
