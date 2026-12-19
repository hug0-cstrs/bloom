import { NextResponse } from "next/server";
import { z } from "zod";
import { logError } from "@/lib/log";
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

  const parsed = SubscriptionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Abonnement invalide" }, { status: 400 });

  const { endpoint, keys } = parsed.data;
  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      user_agent: request.headers.get("user-agent")?.slice(0, 512),
    },
    { onConflict: "endpoint" },
  );
  if (error) {
    logError("Push subscription failed", error);
    return NextResponse.json({ error: "Enregistrement impossible" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
