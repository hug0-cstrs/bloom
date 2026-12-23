import { NextResponse } from "next/server";
import { z } from "zod";
import { logError } from "@/lib/log";
import { allowAttempt } from "@/lib/rate-limit";
import { isAllowedPushEndpoint } from "@/lib/push/endpoint";
import { createClient } from "@/lib/supabase/server";

const SubscriptionSchema = z.object({
  endpoint: z.string().refine(isAllowedPushEndpoint),
  // Clé publique P-256 (65 octets) et secret (16 octets), en base64url
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{87}=?$/),
    auth: z.string().regex(/^[\w-]{22}(==)?$/),
  }),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  if (!(await allowAttempt(`push-subscribe:${data.claims.sub}`, 20))) {
    return NextResponse.json({ error: "Trop d'essais d'affilée" }, { status: 429 });
  }

  const parsed = SubscriptionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Abonnement invalide" }, { status: 400 });

  const { endpoint, keys } = parsed.data;
  // Sur un appareil partagé, l'abonnement passe au compte connecté (voir D31).
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
    p_user_agent: request.headers.get("user-agent")?.slice(0, 512) ?? "",
  });
  if (error) {
    logError("Push subscription failed", error);
    return NextResponse.json({ error: "Enregistrement impossible" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
