import type { NextRequest } from "next/server";
import { buildCsp, createNonce } from "@/lib/csp";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const nonce = createNonce();
  const csp = buildCsp(nonce, process.env.NODE_ENV === "development");

  // Next.js lit le nonce dans l'en-tête de la requête pour le poser sur ses scripts.
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", csp);
  // Heure de la requête, pour la nuit automatique : lire l'horloge pendant le rendu
  // empêcherait Next.js de préparer les écrans à l'avance.
  request.headers.set("x-request-time", String(Date.now()));

  const response = await updateSession(request);
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static/|_next/image|favicon.ico$|sw.js$|manifest.webmanifest$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
