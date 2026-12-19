import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getCronSecret } from "@/lib/env.server";
import { logError } from "@/lib/log";
import { sendPush } from "@/lib/push/server";
import { createAdminClient } from "@/lib/supabase/admin";

const sha256 = (value: string) => createHash("sha256").update(value).digest();

/**
 * Appelée chaque minute par pg_cron (voir supabase/snippets/schedule_reminders.sql).
 * Réserve les rappels dus de façon atomique, puis envoie les notifications.
 */
export async function POST(request: Request) {
  const expected = `Bearer ${getCronSecret()}`;
  const received = request.headers.get("authorization") ?? "";
  // Comparer des empreintes : durée constante, quelle que soit la longueur reçue.
  const authorized = timingSafeEqual(sha256(expected), sha256(received));
  if (!authorized) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const supabase = createAdminClient();
  const { data: reminders, error } = await supabase.rpc("claim_due_reminders", { p_limit: 100 });
  if (error) {
    logError("Claiming reminders failed", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
  if (!reminders?.length) return NextResponse.json({ sent: 0 });

  const userIds = [...new Set(reminders.map((r) => r.user_id))];
  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", userIds);

  let sent = 0;
  const gone: string[] = [];
  for (const r of reminders) {
    for (const s of subs?.filter((s) => s.user_id === r.user_id) ?? []) {
      const result = await sendPush(s, {
        title: r.title,
        body: r.body ?? undefined,
        url: r.url ?? "/",
        tag: `reminder-${r.id}`,
      });
      if (result === "sent") sent++;
      if (result === "gone") gone.push(s.id);
    }
  }
  if (gone.length) await supabase.from("push_subscriptions").delete().in("id", gone);

  return NextResponse.json({ sent, cleaned: gone.length });
}
