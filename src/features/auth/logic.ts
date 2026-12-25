import type { PublicKeyCredentialCreationOptionsJSON } from "@simplewebauthn/server";
import type { z } from "zod";

export type FieldErrors = Record<string, string>;

export type FormState = {
  error?: string;
  fieldErrors?: FieldErrors;
  done?: boolean;
  /** Changement d'adresse : le lien de l'autre boîte reste à ouvrir. */
  waiting?: boolean;
  /** Adresse qui attend sa confirmation. */
  email?: string;
  /** Mot de passe changé, mais cette session n'a pas pu être gardée : il faut se reconnecter. */
  signedOut?: boolean;
  /** Mot de passe accepté : de quoi ajouter Face ID ou une empreinte (D45). */
  passkey?: PublicKeyCredentialCreationOptionsJSON;
};

/** Une seule erreur par champ : la première. */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
}

export const MESSAGES = {
  credentials: "E-mail ou mot de passe incorrect.",
  // Même texte si l'e-mail a déjà un compte : le formulaire ne doit pas le révéler.
  invitation:
    "Ce code d'invitation n'est pas valide ou a déjà servi. Si tu as déjà un espace, connecte-toi.",
  link: "Ce lien a expiré ou a déjà servi. Demande-en un nouveau.",
  tooMany: "Trop d'essais d'affilée. Patiente quelques minutes, puis réessaie.",
  network: "Pas de connexion pour le moment. Réessaie dans un instant.",
  unexpected: "Quelque chose n'a pas fonctionné. Réessaie dans un instant.",
} as const;

/** Traduit une erreur de Supabase Auth. Aucun message technique n'atteint l'écran. */
export function authErrorMessage(error: {
  name?: string;
  code?: string;
  status?: number;
  message?: string;
}): string {
  if (error.message?.includes("invalid_invitation_code")) return MESSAGES.invitation;
  if (error.status === 429) return MESSAGES.tooMany;
  if (error.name === "AuthRetryableFetchError") return MESSAGES.network;
  switch (error.code) {
    case "invalid_credentials":
      return MESSAGES.credentials;
    case "user_already_exists":
    case "email_exists":
      return MESSAGES.invitation;
    case "otp_expired":
      return MESSAGES.link;
    default:
      return MESSAGES.unexpected;
  }
}

export const PASSWORD_HINT = "12 caractères min., dont 1 majuscule, 1 minuscule et 1 chiffre";

export const STRENGTH_LABELS = ["", "à compléter", "correcte", "bonne", "excellente"] as const;

/** De 0 (vide) à 4. En dessous de 2, le mot de passe sera refusé. */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 | 4 {
  if (!password) return 0;
  const accepted =
    password.length >= 12 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password);
  if (!accepted) return 1;
  // « Aaaaaaaaaaa1 » respecte la règle, mais reste facile à deviner.
  if (new Set(password).size < 8) return 2;
  if (password.length >= 16) return 4;
  return password.length >= 14 || /[^a-zA-Z0-9]/.test(password) ? 3 : 2;
}
