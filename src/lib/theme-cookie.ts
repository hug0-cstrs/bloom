import "server-only";
import { cookies } from "next/headers";
import { parseChoice, serializeChoice, themeAt, type ThemeChoice } from "./theme-choice";
import type { ThemeId } from "./themes";

const NAME = "bloom-theme";

/**
 * Copie du choix de `profiles` sur l'appareil. Le serveur la lit pour envoyer la page
 * déjà dans le bon thème : aucun flash, même avant la connexion.
 */
export async function getDeviceChoice(): Promise<ThemeChoice> {
  return parseChoice((await cookies()).get(NAME)?.value);
}

/** Thème à montrer maintenant sur cet appareil. */
export async function getDeviceTheme(): Promise<ThemeId> {
  return themeAt(await getDeviceChoice(), new Date());
}

/** Uniquement dans une Server Action : la page affichée est alors rendue à nouveau. */
export async function setDeviceChoice(choice: ThemeChoice) {
  (await cookies()).set(NAME, serializeChoice(choice), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
