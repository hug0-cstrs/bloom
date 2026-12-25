import { z } from "zod";

/** Une variable vide dans `.env.local` équivaut à une variable absente. */
export function readEnv<T extends z.ZodObject>(
  schema: T,
  values: Record<string, string | undefined>,
): z.output<T> {
  const defined = Object.fromEntries(Object.entries(values).filter(([, value]) => value));
  const parsed = schema.safeParse(defined);
  if (parsed.success) return parsed.data;

  // Uniquement les noms : une valeur ne doit jamais finir dans les logs.
  const names = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
  throw new Error(`Invalid or missing environment variables: ${names.join(", ")}`);
}

/** Une clé secrète Supabase contourne la RLS : elle ne doit jamais atteindre le navigateur. */
function isSecretSupabaseKey(key: string): boolean {
  if (key.startsWith("sb_secret_")) return true;
  const payload = key.split(".")[1];
  if (!payload) return false;
  try {
    const claims: unknown = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return (
      typeof claims === "object" &&
      claims !== null &&
      "role" in claims &&
      claims.role === "service_role"
    );
  } catch {
    return false;
  }
}

const SupabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().refine((key) => !isSecretSupabaseKey(key)),
});

// Next.js remplace `process.env.NEXT_PUBLIC_*` à la compilation : chaque nom doit
// être écrit en entier, sinon la valeur est absente du navigateur.
export function getSupabaseEnv() {
  const env = readEnv(SupabaseEnvSchema, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  return {
    url: env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

/** Adresse publique de l'app. `null` sur une préversion, qui n'en a pas de fixe. */
export function getSiteUrl(): URL | null {
  return URL.parse(process.env.NEXT_PUBLIC_SITE_URL ?? "");
}

export function getVapidPublicKey(): string {
  return readEnv(z.object({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string() }), {
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  }).NEXT_PUBLIC_VAPID_PUBLIC_KEY;
}
