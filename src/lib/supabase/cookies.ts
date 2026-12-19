import type { CookieOptionsWithName } from "@supabase/ssr";

/**
 * `httpOnly` : la session est illisible depuis le JavaScript de la page. En
 * contrepartie, Supabase ne s'utilise que côté serveur (décision D21).
 */
export const SESSION_COOKIE_OPTIONS: CookieOptionsWithName = {
  path: "/",
  sameSite: "lax",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
};
