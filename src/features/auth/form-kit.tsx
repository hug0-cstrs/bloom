"use client";

import { cn } from "cn";
import { EyeIcon, EyeOffIcon, InfoIcon, LockIcon } from "lucide-react";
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
import { SparkleIcon } from "@/components/bloom/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MESSAGES, type FormState } from "./logic";
import { Medallion } from "./screen";

/* Socle des formulaires qui demandent un mot de passe : connexion, compte, verrou du journal. */

type AuthAction = (previous: FormState, formData: FormData) => Promise<FormState>;

export function useAuthForm(action: AuthAction) {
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

export function AuthForm({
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

export function FormError({ children }: { children?: string }) {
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
export function SubmitButton({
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

export function Field({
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

export function PasswordField(
  props: Omit<ComponentProps<typeof Field>, "icon" | "type" | "trailing">,
) {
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

/** Affiché dans une feuille : son titre est celui de la feuille, la réussite est annoncée. */
export function SheetSuccess({ children }: { children: ReactNode }) {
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
