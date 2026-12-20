import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { LOGIN_PATH } from "./paths";

/** À appeler dans chaque page ou requête de `(app)`, sous `<Suspense>`. */
export const requireUser = cache(async () => {
  // Supabase lit l'heure pour juger la session : jamais pendant un prérendu.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) redirect(LOGIN_PATH);
  return { supabase, userId: data.claims.sub };
});
