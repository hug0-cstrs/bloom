"use client";

import { cn } from "cn";
import {
  EyeIcon,
  EyeOffIcon,
  InfoIcon,
  KeyRoundIcon,
  LockIcon,
  MailCheckIcon,
  MailIcon,
  PenLineIcon,
} from "lucide-react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
  type SubmitEvent,
} from "react";
import { BloomCard } from "@/components/bloom/card";
import { SparkleIcon } from "@/components/bloom/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { FAREWELL_PATH } from "@/lib/auth/paths";
import { changeEmail, changePassword } from "./account-actions";
import { clearLocalData } from "./local-data";
import {
  MESSAGES,
  PASSWORD_HINT,
  passwordStrength,
  STRENGTH_LABELS,
  type FormState,
} from "./logic";
import { DELETE_WORD } from "./schemas";
import { Medallion } from "./screen";

/* ------------------------------------------------------------------ Socle */

type AuthAction = (previous: FormState, formData: FormData) => Promise<FormState>;

function useAuthForm(action: AuthAction) {
  const [state, dispatch, pending] = useActionState<FormState, FormData>(
    async (previous, formData) => {
      try {
        return await action(previous, formData);
      } catch (error) {
        // redirect() passe par une exception, à laisser à Next.js.
        unstable_rethrow(error);
        return { error: navigator.onLine ? MESSAGES.unexpected : MESSAGES.network };
      }
    },
    {},
  );

  // Pas de prop `action` : React viderait tous les champs après une erreur.
  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return { state, pending, onSubmit };
}

function AuthForm({
  state,
  onSubmit,
  children,
}: {
  state: FormState;
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.fieldErrors) {
      ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [state]);

  // `post` : si le JavaScript n'a pas chargé, un mot de passe ne finit jamais dans l'URL.
  return (
    <form ref={ref} method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      {children}
    </form>
  );
}

function FormError({ children }: { children?: string }) {
  return (
    <div role="alert" className="empty:hidden">
      {children && (
        <p className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
          <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {children}
        </p>
      )}
    </div>
  );
}

const noSubscription = () => () => {};

/**
 * Inactif tant que la page n'est pas prête : envoyé trop tôt, le formulaire rechargerait
 * la page et viderait les champs, sans explication.
 */
function SubmitButton({
  pending,
  variant,
  children,
}: {
  pending: boolean;
  variant?: "destructive";
  children: ReactNode;
}) {
  const ready = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  return (
    <Button
      type="submit"
      size="lg"
      variant={variant}
      disabled={!ready}
      aria-disabled={pending}
      className="w-full disabled:opacity-70 aria-disabled:opacity-70"
    >
      {pending ? "Un instant…" : children}
    </Button>
  );
}

function Field({
  label,
  icon: Icon,
  error,
  hint,
  trailing,
  children,
  className,
  ...props
}: Omit<ComponentProps<"input">, "id"> & {
  label: string;
  icon: ComponentType<{ className?: string }>;
  error?: string;
  hint?: string;
  trailing?: ReactNode;
}) {
  const id = useId();
  const describedBy = cn(hint && `${id}-hint`, error && `${id}-error`) || undefined;

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Icon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn("pl-12", trailing && "pr-13", className)}
          {...props}
        />
        {trailing}
      </div>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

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

function PasswordField(props: Omit<ComponentProps<typeof Field>, "icon" | "type" | "trailing">) {
  const [visible, setVisible] = useState(false);
  const Eye = visible ? EyeOffIcon : EyeIcon;

  return (
    <Field
      {...props}
      icon={LockIcon}
      type={visible ? "text" : "password"}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Afficher le mot de passe"
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
          className="absolute top-0.5 right-1 text-muted-foreground"
        >
          <Eye />
        </Button>
      }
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

/** Affiché dans une feuille : son titre est celui de la feuille, la réussite est annoncée. */
function SheetSuccess({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-4 text-center">
      <Medallion>
        <SparkleIcon />
      </Medallion>
      <p role="status" className="text-muted-foreground">
        {children}
      </p>
    </div>
  );
}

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

/** Arrête les notifications et vide l'appareil : le compte n'existe plus. */
async function leaveDevice() {
  const registration = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
  const subscription = await registration?.pushManager?.getSubscription().catch(() => null);
  await subscription?.unsubscribe().catch(() => false);
  await clearLocalData().catch(() => undefined);
}

export function DeleteAccountForm() {
  const { state, pending, onSubmit } = useAuthForm(deleteAccount);

  useEffect(() => {
    if (!state.done) return;
    // Rechargement complet : rien de ce qui était affiché ne reste en mémoire.
    void leaveDevice().finally(() => window.location.replace(FAREWELL_PATH));
  }, [state.done]);

  if (state.done) {
    return (
      <p role="status" className="py-4 text-center text-muted-foreground">
        Ton espace se referme…
      </p>
    );
  }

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
