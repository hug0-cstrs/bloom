import { NextResponse } from "next/server";
import { logError } from "@/lib/log";
import { deliveryReport, mapLimit, sendPush } from "@/lib/push/server";
import { allowAttempt } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

/** Texte fixe (docs/CONTENT.md § 4) : rien de ce que la personne a écrit. */
const TEST_PAYLOAD = {
  title: "Bloom est bien connectée ✨",
  body: "Tes rappels arriveront ici.",
  url: "/",
  tag: "bloom-test",
};

/**
 * Notification de test vers les appareils du compte connecté.
 * Authentifiée, limitée à 5 par quart d'heure : elle ne peut servir à inonder personne.
 */
export async function POST() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  if (!(await allowAttempt(`push-test:${userId}`, 5))) {
    return NextResponse.json({ error: "Trop d'essais d'affilée" }, { status: 429 });
  }

  // RLS : seuls les appareils de ce compte.
  const { data: subs, error } = await supabase
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  if (error) {
    logError("Loading push subscriptions failed", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
  if (subs.length === 0) {
    return NextResponse.json({ error: "Aucun appareil abonné" }, { status: 404 });
  }

  const results = await mapLimit(subs, 5, async (sub) => ({
    subscriptionId: sub.id,
    result: await sendPush(sub, TEST_PAYLOAD),
  }));
  const report = deliveryReport(results);
  if (report.gone.length) {
    const { error: goneError } = await supabase
      .from("push_subscriptions")
      .delete()
      .in("id", report.gone);
    if (goneError) logError("Removing expired subscriptions failed", goneError);
  }

  return NextResponse.json({ sent: report.sent, devices: subs.length });
}
