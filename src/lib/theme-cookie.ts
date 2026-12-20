import "server-only";
import { cookies } from "next/headers";
import { toThemeId, type ThemeId } from "./themes";

const NAME = "bloom-theme";

/**
 * Copie de `profiles.theme` sur l'appareil. Le serveur la lit pour envoyer la page
 * déjà dans le bon thème : aucun flash, même avant la connexion.
 */
export async function getDeviceTheme(): Promise<ThemeId> {
  return toThemeId((await cookies()).get(NAME)?.value);
}

/** Uniquement dans une Server Action : la page affichée est alors rendue à nouveau. */
export async function setDeviceTheme(theme: ThemeId) {
  (await cookies()).set(NAME, theme, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
