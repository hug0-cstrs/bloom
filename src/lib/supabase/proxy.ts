import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isGuestPath, isPublicPath, LOGIN_PATH } from "@/lib/auth/paths";
import { getSupabaseEnv } from "@/lib/env";
import { SESSION_COOKIE_OPTIONS } from "@/lib/supabase/cookies";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Tolérance pour un premier lancement en local. En production, une
  // configuration absente doit échouer au lieu de laisser passer sans session.
  if (process.env.NODE_ENV !== "production" && !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return response;
  }

  const { url, publishableKey } = getSupabaseEnv();
  const supabase = createServerClient(url, publishableKey, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Ne rien exécuter entre createServerClient et getClaims().
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims.sub);
  const { pathname, search } = request.nextUrl;

  // Une Server Action revérifie l'auth et renvoie elle-même son message.
  if (request.method === "POST" && request.headers.has("next-action")) return response;

  if (!signedIn && !isPublicPath(pathname)) {
    const url = new URL(LOGIN_PATH, request.nextUrl);
    if (pathname !== "/") url.searchParams.set("suite", pathname + search);
    return redirectTo(url, response);
  }
  if (signedIn && isGuestPath(pathname)) {
    return redirectTo(new URL("/", request.nextUrl), response);
  }
  return response;
}

/** Garde les cookies de session rafraîchis ou effacés, sinon la session serait perdue. */
function redirectTo(url: URL, response: NextResponse) {
  const redirect = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}
