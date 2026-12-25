import "server-only";
import { cookies, headers } from "next/headers";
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

/** Thème à montrer sur cet appareil, à l'heure de la requête (`proxy.ts`). */
export async function getDeviceTheme(): Promise<ThemeId> {
  const [choice, requestHeaders] = await Promise.all([getDeviceChoice(), headers()]);
  const time = Number(requestHeaders.get("x-request-time"));
  // Sans heure, le thème de la journée : `NightKeeper` corrige dès l'affichage.
  return time > 0 ? themeAt(choice, new Date(time)) : choice.theme;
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
