"use client";

import { cn } from "cn";
import { KeyRoundIcon, MailCheckIcon, MailIcon, PenLineIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { SparkleIcon } from "@/components/bloom/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  confirmEmail,
  confirmEmailChange,
  requestPasswordReset,
  resendConfirmation,
  resetPassword,
  signIn,
  signUp,
} from "./actions";
import { deleteAccount } from "@/features/account/actions";
import { changeEmail, changePassword } from "./account-actions";
import {
  AuthForm,
  Field,
  FormError,
  PasswordField,
  SheetSuccess,
  SubmitButton,
  useAuthForm,
} from "./form-kit";
import {
  MESSAGES,
  PASSWORD_HINT,
  passwordStrength,
  STRENGTH_LABELS,
  type FormState,
} from "./logic";
import { DELETE_WORD } from "./schemas";
import { Medallion } from "./screen";

function EmailField({ error }: { error?: string }) {
  return (
    <Field
      label="Adresse e-mail"
      icon={MailIcon}
      error={error}
      name="email"
      type="email"
      inputMode="email"
      autoComplete="username"
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      placeholder="toi@exemple.fr"
    />
  );
}

/** Lu par le générateur de mots de passe d'iOS, pour en proposer un qui soit accepté. */
const PASSWORD_RULES = {
  passwordrules: "minlength: 12; maxlength: 64; required: lower; required: upper; required: digit;",
};

function NewPasswordFields({
  errors,
  label = "Mot de passe",
}: {
  errors: FormState["fieldErrors"];
  label?: string;
}) {
  const [password, setPassword] = useState("");
  const strength = passwordStrength(password);

  return (
    <>
      <PasswordField
        label={label}
        name="password"
        autoComplete="new-password"
        error={errors?.password}
        hint={PASSWORD_HINT}
        onChange={(event) => setPassword(event.currentTarget.value)}
        {...PASSWORD_RULES}
      >
        <div aria-hidden="true" className="grid grid-cols-4 gap-1">
          {[1, 2, 3, 4].map((step) => (
            <span key={step} className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
              <span
                className={cn(
                  "block size-full origin-left rounded-full bg-gold transition-transform duration-300 ease-soft",
                  strength < step && "scale-x-0",
                )}
              />
            </span>
          ))}
        </div>
        <p role="status" className="text-sm font-semibold empty:hidden">
          {strength > 0 && `Robustesse : ${STRENGTH_LABELS[strength]}`}
        </p>
      </PasswordField>
      <PasswordField
        label="Confirmer le mot de passe"
        name="confirmation"
        autoComplete="new-password"
        error={errors?.confirmation}
        {...PASSWORD_RULES}
      />
    </>
  );
}

const TEXT_LINK =
  "font-semibold text-foreground underline decoration-gold decoration-2 underline-offset-4";

/** Titre qui reçoit le focus quand son bloc remplace un formulaire. */
function FocusedTitle({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <h1 ref={ref} tabIndex={-1} className="type-section outline-none">
      {children}
    </h1>
  );
}

/* ------------------------------------------------------------- Formulaires */

/** `children` : champs cachés, qui peuvent arriver après le reste. */
export function SignInForm({ children }: { children?: ReactNode }) {
  const { state, pending, onSubmit } = useAuthForm(signIn);

  return (
    <AuthForm state={state} onSubmit={onSubmit}>
      {children}
      <EmailField error={state.fieldErrors?.email} />
      <PasswordField
        label="Mot de passe"
        name="password"
        autoComplete="current-password"
        error={state.fieldErrors?.password}
      />
      <FormError>{state.error}</FormError>
      <div className="flex justify-end">
        <Link
          href="/mot-de-passe"
          className="-my-2 py-3 text-sm font-semibold text-muted-foreground underline-offset-4 hover:underline"
        >
          Mot de passe oublié ?
        </Link>
      </div>
      <SubmitButton pending={pending}>Se connecter</SubmitButton>
    </AuthForm>
  );
}

export function SignUpForm() {
  const { state, pending, onSubmit } = useAuthForm(signUp);
  const errors = state.fieldErrors;
  const consentId = useId();

  return (
    <AuthForm state={state} onSubmit={onSubmit}>
      <Field
        label="Ton prénom"
        icon={SparkleIcon}
        error={errors?.displayName}
        name="displayName"
        autoComplete="given-name"
        maxLength={50}
      />
      <EmailField error={errors?.email} />
      <NewPasswordFields errors={errors} />
      <Field
        label="Code d'invitation"
        icon={KeyRoundIcon}
        error={errors?.invitationCode}
        hint="Fourni avec ton invitation"
        name="invitationCode"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        placeholder="BLOOM-XXXX-XXXX-XXXX"
        className="uppercase"
      />
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <Checkbox
            id={consentId}
            name="consent"
            aria-invalid={Boolean(errors?.consent)}
            aria-describedby={errors?.consent ? `${consentId}-error` : undefined}
            className="size-6 rounded-sm after:-inset-2.75 data-checked:border-gold data-checked:bg-gold data-checked:text-gold-foreground dark:data-checked:bg-gold"
          />
          <p className="text-sm">
            <label htmlFor={consentId} className="py-3">
              J&apos;accepte la
            </label>{" "}
            <Link href="/confidentialite" className={cn(TEXT_LINK, "py-3")}>
              politique de confidentialité
            </Link>
          </p>
        </div>
        {errors?.consent && (
          <p id={`${consentId}-error`} className="text-sm text-destructive">
            {errors.consent}
          </p>
        )}
      </div>
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending}>Créer mon espace</SubmitButton>
    </AuthForm>
  );
}

const RESEND_DELAY = 60;

export function ResendButton() {
  const [seconds, setSeconds] = useState(RESEND_DELAY);
  const [message, setMessage] = useState("");
  const waiting = seconds > 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setSeconds((value) => value - 1), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  async function resend() {
    setSeconds(RESEND_DELAY);
    setMessage("");
    try {
      const result = await resendConfirmation();
      setMessage(result.error ?? "C'est reparti. Pense à regarder dans tes indésirables.");
    } catch {
      setMessage(MESSAGES.network);
    }
  }

  return (
    <div className="space-y-3">
      <Button variant="outline" size="lg" disabled={waiting} onClick={resend} className="bg-card">
        Renvoyer l&apos;e-mail
        {waiting && <span className="font-normal tabular-nums">dans {seconds} s</span>}
      </Button>
      <p role="status" className="text-sm text-muted-foreground">
        {message}
      </p>
    </div>
  );
}

/** Un bouton, et non une confirmation dès l'ouverture : les anti-spam ouvrent les liens reçus. */
export function ConfirmEmailForm({ token }: { token: string }) {
  const { state, pending, onSubmit } = useAuthForm(confirmEmail);

  return (
    <AuthForm state={state} onSubmit={onSubmit}>
      <input type="hidden" name="token" value={token} />
      <FormError>{state.error}</FormError>
      {state.error ? (
        <Link href="/connexion" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          Aller à la connexion
        </Link>
      ) : (
        <SubmitButton pending={pending}>Activer mon espace</SubmitButton>
      )}
    </AuthForm>
  );
}

/** Un des deux liens du changement d'adresse, ouvert depuis l'ancienne ou la nouvelle boîte. */
export function ConfirmEmailChangeCard({ token }: { token: string }) {
  const { state, pending, onSubmit } = useAuthForm(confirmEmailChange);

  if (state.done) {
    return (
      <BloomCard className="space-y-5 p-6 text-center">
        <Medallion>
          <MailCheckIcon />
        </Medallion>
        <div className="space-y-2">
          <FocusedTitle>{state.waiting ? "Plus qu'une étape" : "C'est fait"}</FocusedTitle>
          <p className="text-muted-foreground">
            {state.waiting
              ? "Ouvre aussi le lien envoyé à ton autre adresse : les deux confirmations sont nécessaires."
              : "Ta nouvelle adresse est enregistrée. Utilise-la désormais pour te connecter."}
          </p>
        </div>
        <Link href="/profil" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          Revenir dans Bloom
        </Link>
      </BloomCard>
    );
  }

  return (
    <BloomCard className="space-y-5 p-6 text-center">
      <div className="space-y-2">
        <h1 className="type-section">Nouvelle adresse</h1>
        <p className="text-muted-foreground">Confirme que ce changement vient bien de toi.</p>
      </div>
      <AuthForm state={state} onSubmit={onSubmit}>
        <input type="hidden" name="token" value={token} />
        <FormError>{state.error}</FormError>
        {state.error ? (
          <Link href="/profil" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
            Revenir dans Bloom
          </Link>
        ) : (
          <SubmitButton pending={pending}>Confirmer le changement</SubmitButton>
        )}
      </AuthForm>
    </BloomCard>
  );
}

export function ForgotPasswordCard() {
  const { state, pending, onSubmit } = useAuthForm(requestPasswordReset);

  if (state.done) {
    return (
      <BloomCard className="space-y-5 p-6 text-center">
        <Medallion>
          <MailCheckIcon />
        </Medallion>
        <div className="space-y-2">
          <FocusedTitle>Regarde ta boîte mail</FocusedTitle>
          <p className="text-muted-foreground">
            Si un espace existe avec cette adresse, un lien vient de partir. Une fois ton nouveau
            mot de passe choisi, reviens dans Bloom depuis ton écran d&apos;accueil.
          </p>
        </div>
        <Link
          href="/connexion"
          className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}
        >
          Retour à la connexion
        </Link>
      </BloomCard>
    );
  }

  return (
    <BloomCard className="space-y-5 p-6">
      <div className="space-y-2">
        <h1 className="type-section">Mot de passe oublié ?</h1>
        <p className="text-muted-foreground">
          Indique ton e-mail, on t&apos;envoie un lien pour en choisir un nouveau.
        </p>
      </div>
      <AuthForm state={state} onSubmit={onSubmit}>
        <EmailField error={state.fieldErrors?.email} />
        <FormError>{state.error}</FormError>
        <SubmitButton pending={pending}>Envoyer le lien</SubmitButton>
      </AuthForm>
    </BloomCard>
  );
}

export function NewPasswordCard({ token }: { token: string }) {
  const { state, pending, onSubmit } = useAuthForm(resetPassword);

  if (state.done) {
    return (
      <BloomCard className="space-y-5 p-6 text-center">
        <Medallion>
          <SparkleIcon />
        </Medallion>
        <div className="space-y-2">
          <FocusedTitle>C&apos;est tout bon</FocusedTitle>
          <p className="text-muted-foreground">
            Ton nouveau mot de passe est prêt. Si Bloom est sur ton écran d&apos;accueil, ouvre-la
            de là-bas et reconnecte-toi.
          </p>
        </div>
        <Link
          href="/connexion"
          className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full")}
        >
          Me connecter ici
        </Link>
      </BloomCard>
    );
  }

  return (
    <BloomCard className="space-y-5 p-6">
      <div className="space-y-2">
        <h1 className="type-section">Choisis un nouveau mot de passe</h1>
        <p className="text-muted-foreground">Tes autres appareils seront déconnectés.</p>
      </div>
      <AuthForm state={state} onSubmit={onSubmit}>
        <input type="hidden" name="token" value={token} />
        <NewPasswordFields errors={state.fieldErrors} />
        <FormError>{state.error}</FormError>
        {state.error && (
          <Link href="/mot-de-passe" className={cn(TEXT_LINK, "inline-block py-3 text-sm")}>
            Demander un nouveau lien
          </Link>
        )}
        <SubmitButton pending={pending}>Enregistrer</SubmitButton>
      </AuthForm>
    </BloomCard>
  );
}

/* ------------------------------------------------- Compte, depuis le profil */

/** `email` : lu par les gestionnaires de mots de passe, pour mettre à jour la bonne entrée. */
export function ChangePasswordForm({ email }: { email: string }) {
  const { state, pending, onSubmit } = useAuthForm(changePassword);

  if (state.done) {
    return (
      <SheetSuccess>
        {state.signedOut
          ? "Ton nouveau mot de passe est actif. Reconnecte-toi avec lui pour continuer."
          : "Ton nouveau mot de passe est actif. Tes autres appareils devront se reconnecter."}
      </SheetSuccess>
    );
  }

  return (
    <AuthForm state={state} onSubmit={onSubmit}>
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <PasswordField
        label="Mot de passe actuel"
        name="current"
        autoComplete="current-password"
        error={state.fieldErrors?.current}
      />
      <NewPasswordFields label="Nouveau mot de passe" errors={state.fieldErrors} />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending}>Changer mon mot de passe</SubmitButton>
    </AuthForm>
  );
}

export function ChangeEmailForm() {
  const { state, pending, onSubmit } = useAuthForm(changeEmail);

  if (state.done) {
    return (
      <SheetSuccess>
        Deux liens sont partis : l&apos;un à ton adresse actuelle, l&apos;autre à {state.email}.
        Ouvre les deux pour terminer le changement.
      </SheetSuccess>
    );
  }

  return (
    <AuthForm state={state} onSubmit={onSubmit}>
      <Field
        label="Nouvelle adresse"
        icon={MailIcon}
        error={state.fieldErrors?.email}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="toi@exemple.fr"
      />
      <PasswordField
        label="Mot de passe"
        name="password"
        autoComplete="current-password"
        hint="Pour confirmer que c'est bien toi."
        error={state.fieldErrors?.password}
      />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending}>Changer d&apos;adresse</SubmitButton>
    </AuthForm>
  );
}

export function DeleteAccountForm() {
  // En cas de réussite, l'action redirige vers /au-revoir, qui vide l'appareil.
  const { state, pending, onSubmit } = useAuthForm(deleteAccount);

  return (
    <AuthForm state={state} onSubmit={onSubmit}>
      <PasswordField
        label="Mot de passe"
        name="password"
        autoComplete="current-password"
        hint="Pour confirmer que c'est bien toi."
        error={state.fieldErrors?.password}
      />
      <Field
        label={`Écris ${DELETE_WORD} pour confirmer`}
        icon={PenLineIcon}
        error={state.fieldErrors?.confirmation}
        name="confirmation"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
      />
      <FormError>{state.error}</FormError>
      <SubmitButton pending={pending} variant="destructive">
        Supprimer définitivement
      </SubmitButton>
    </AuthForm>
  );
}
