import { z } from "zod";

/** Version de la politique acceptée à l'inscription, à changer avec la page `/confidentialite`. */
export const PRIVACY_VERSION = "2026-12-25-11";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Cette adresse est trop longue.")
  .pipe(z.email("Cette adresse e-mail semble incomplète."));

/** Même règle que Supabase Auth (D17). bcrypt ignore tout ce qui dépasse 72 octets. */
const newPassword = z
  .string()
  .min(12, "Il faut au moins 12 caractères.")
  .regex(/[a-z]/, "Ajoute une minuscule.")
  .regex(/[A-Z]/, "Ajoute une majuscule.")
  .regex(/[0-9]/, "Ajoute un chiffre.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "72 caractères au maximum.");

/** Accepte minuscules, espaces et tirets oubliés, puis rend la forme BLOOM-XXXX-XXXX-XXXX. */
const invitationCode = z
  .string()
  .transform((value) => value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .pipe(z.string().regex(/^BLOOM[A-Z0-9]{12}$/, "Ce code semble incomplet."))
  .transform((value) => value.match(/^BLOOM|.{4}/g)!.join("-"));

const samePassword = (data: { password: string; confirmation: string }) =>
  data.password === data.confirmation;
const samePasswordIssue = {
  path: ["confirmation"],
  error: "Les deux mots de passe sont différents.",
};

export const SignInSchema = z.object({
  email,
  password: z.string().min(1, "Écris ton mot de passe."),
  suite: z.string().optional(),
});

export const SignUpSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, "Comment veux-tu qu'on t'appelle ?")
      .max(50, "50 caractères au maximum."),
    email,
    password: newPassword,
    confirmation: z.string(),
    invitationCode,
    consent: z.literal("on", "Il faut accepter la politique pour créer ton espace."),
  })
  .refine(samePassword, samePasswordIssue);

export const EmailSchema = z.object({ email });

export const NewPasswordSchema = z
  .object({
    token: z.string().min(1).max(512),
    password: newPassword,
    confirmation: z.string(),
  })
  .refine(samePassword, samePasswordIssue);

export const TokenSchema = z.object({ token: z.string().min(1).max(512) });

/** Le mot de passe actuel n'est jamais validé sur sa forme : il a pu être choisi avant D17. */
const currentPassword = z.string().min(1, "Écris ton mot de passe actuel.").max(200);

export const ChangePasswordSchema = z
  .object({ current: currentPassword, password: newPassword, confirmation: z.string() })
  .refine(samePassword, samePasswordIssue)
  .refine((data) => data.current !== data.password, {
    path: ["password"],
    error: "Choisis un mot de passe différent de l'actuel.",
  });

export const ChangeEmailSchema = z.object({ email, password: currentPassword });

/** Mot à recopier avant de supprimer le compte (D34). */
export const DELETE_WORD = "SUPPRIMER";

/** La casse est libre : le clavier de l'iPhone met souvent une majuscule seule. */
export const DeleteAccountSchema = z.object({
  password: currentPassword,
  confirmation: z
    .string()
    .max(40)
    .refine((value) => value.trim().toUpperCase() === DELETE_WORD, {
      error: `Écris ${DELETE_WORD} pour confirmer.`,
    }),
});
