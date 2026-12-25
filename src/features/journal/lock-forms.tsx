"use client";

import { cn } from "cn";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  AuthForm,
  FormError,
  PasswordField,
  SheetSuccess,
  SubmitButton,
  useAuthForm,
} from "@/features/auth/form-kit";
import { MESSAGES, type FormState } from "@/features/auth/logic";
import { openJournal, setJournalLock } from "./lock-actions";
import { markOpen } from "./lock-store";
import { AWAY_MINUTES } from "./lock-time";
import { removePasskey } from "./passkey-actions";
import { AddPasskey, OpenWithPasskey } from "./passkey-buttons";
import { DEVICE_TEXT, type Device } from "./passkey-device";
import type { Passkeys } from "./passkeys";

const UNAVAILABLE =
  "Cet appareil ne propose ni visage, ni empreinte, ni code ici. Ton mot de passe reste là.";

/** Lu par les gestionnaires de mots de passe : ils proposent alors la bonne entrée. */
function AccountEmail({ email }: { email: string }) {
  return (
    <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
  );
}

/** Le formulaire disparaît : la lecture reprend au début du contenu. */
function reveal() {
  markOpen();
  document.getElementById("contenu")?.focus({ preventScroll: true });
}

async function openHere(previous: FormState, formData: FormData): Promise<FormState> {
  const state = await openJournal(previous, formData);
  if (state.done) reveal();
  return state;
}

function OpenJournalForm({ email, autoFocus }: { email: string; autoFocus: boolean }) {
  const { state, pending, onSubmit } = useAuthForm(openHere);
  return (
    <AuthForm state={state} onSubmit={onSubmit}>
      <AccountEmail email={email} />
      <PasswordField
        label="Mot de passe"
        name="password"
        autoComplete="current-password"
        enterKeyHint="go"
        autoFocus={autoFocus}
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

/** `device` : cet appareil peut ouvrir le journal lui-même. Le mot de passe reste à un toucher. */
export function OpenJournal({ email, device }: { email: string; device: Device | null }) {
  const [typing, setTyping] = useState(false);
  if (!device || typing) return <OpenJournalForm email={email} autoFocus={typing} />;
  return (
    <div className="space-y-3">
      <OpenWithPasskey device={device} onOpen={reveal} />
      <Button variant="ghost" size="lg" className="w-full" onClick={() => setTyping(true)}>
        Écrire mon mot de passe
      </Button>
    </div>
  );
}

type Goal = "on" | "add" | "off";

/** Dans une feuille du profil, démontée à la fermeture. */
export function JournalLockForm({
  enabled,
  email,
  passkeys,
}: {
  enabled: boolean;
  email: string;
  passkeys: Passkeys;
}) {
  // Le réglage change en cours de route : l'étape, elle, reste celle qu'on a choisie.
  const [goal, setGoal] = useState<Goal | null>(enabled ? null : "on");
  if (!goal) return <LockSettings passkeys={passkeys} onChoose={setGoal} />;
  return <LockStep goal={goal} email={email} device={passkeys.device} />;
}

function LockSettings({
  passkeys,
  onChoose,
}: {
  passkeys: Passkeys;
  onChoose: (goal: Goal) => void;
}) {
  return (
    <div className="space-y-5">
      <p className="text-muted-foreground">
        Ton journal se referme après {AWAY_MINUTES} minutes hors de Bloom. Ton mot de passe
        l&apos;ouvre toujours.
      </p>
      {passkeys.list.length > 0 && (
        <section aria-labelledby="passkeys" className="space-y-1">
          <h3 id="passkeys" className="font-semibold">
            Appareils qui l&apos;ouvrent aussi
          </h3>
          <ul className="divide-y">
            {passkeys.list.map((key) => (
              <PasskeyRow key={key.id} passkey={key} />
            ))}
          </ul>
        </section>
      )}
      <div className="space-y-3">
        {!passkeys.here && (
          <Button size="lg" className="w-full" onClick={() => onChoose("add")}>
            {DEVICE_TEXT[passkeys.device].add}
          </Button>
        )}
        <Button variant="outline" size="lg" className="w-full" onClick={() => onChoose("off")}>
          Retirer le verrou
        </Button>
      </div>
    </div>
  );
}

function PasskeyRow({ passkey }: { passkey: Passkeys["list"][number] }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const { name } = DEVICE_TEXT[passkey.device];
  const added = `Ajouté le ${passkey.addedOn}`;

  function remove() {
    if (pending) return;
    startTransition(async () => {
      const result = await removePasskey({ id: passkey.id }).catch(() => null);
      if (!result?.ok) setError(result?.error ?? MESSAGES.network);
    });
  }

  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p>{passkey.here ? `${name} · cet appareil` : name}</p>
          <p className="text-sm text-muted-foreground">{added}</p>
        </div>
        <Button
          variant="ghost"
          aria-disabled={pending}
          aria-label={`Retirer : ${name}, ${added.toLowerCase()}`}
          onClick={remove}
        >
          Retirer
        </Button>
      </div>
      <FormError>{error}</FormError>
    </li>
  );
}

const STEPS: Record<Goal, { intro: string; submit: string }> = {
  on: {
    intro: "Si quelqu'un prend ton téléphone, ton journal reste fermé. Ton mot de passe l'ouvre.",
    submit: "Mettre le verrou",
  },
  add: {
    intro: "Écris d'abord ton mot de passe : personne d'autre ne doit pouvoir ajouter un appareil.",
    submit: "Continuer",
  },
  off: {
    intro: "Écris ton mot de passe pour retirer le verrou. Les appareils ajoutés seront oubliés.",
    submit: "Retirer le verrou",
  },
};

function LockStep({ goal, email, device }: { goal: Goal; email: string; device: Device }) {
  const { state, pending, onSubmit } = useAuthForm(setJournalLock);
  const [added, setAdded] = useState(false);

  if (added) {
    return <SheetSuccess>C&apos;est prêt : cet appareil ouvre ton journal.</SheetSuccess>;
  }
  if (state.done) {
    return (
      <div className="space-y-5">
        {goal === "on" && (
          <SheetSuccess>Ton journal est fermé. Ton mot de passe l&apos;ouvrira.</SheetSuccess>
        )}
        {goal === "off" && (
          <SheetSuccess>Ton journal s&apos;ouvre de nouveau directement.</SheetSuccess>
        )}
        {goal === "add" && (
          <p className="text-muted-foreground">
            Ton visage et ton empreinte restent sur ton appareil. Bloom ne les reçoit jamais.
          </p>
        )}
        {state.passkey ? (
          <AddPasskey
            device={device}
            options={state.passkey}
            onAdded={() => setAdded(true)}
            unavailable={goal === "add" ? UNAVAILABLE : undefined}
          />
        ) : (
          goal === "add" && <p className="text-muted-foreground">{UNAVAILABLE}</p>
        )}
      </div>
    );
  }

  return (
    <AuthForm state={state} onSubmit={onSubmit}>
      <AccountEmail email={email} />
      <input type="hidden" name="lock" value={goal} />
      <p className="text-muted-foreground">{STEPS[goal].intro}</p>
      {goal === "on" && (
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
        // Choisie d'un toucher, l'étape attend la saisie.
        autoFocus={goal !== "on"}
        error={state.fieldErrors?.password}
      />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending}>{STEPS[goal].submit}</SubmitButton>
    </AuthForm>
  );
}
