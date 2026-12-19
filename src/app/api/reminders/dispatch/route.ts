import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getCronSecret } from "@/lib/env.server";
import { sendPush } from "@/lib/push/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Appelée chaque minute par pg_cron (voir supabase/snippets/schedule_reminders.sql).
 * Réserve les rappels dus de façon atomique, puis envoie les notifications.
 */
export async function POST(request: Request) {
  const expected = `Bearer ${getCronSecret()}`;
  const received = request.headers.get("authorization") ?? "";
  const authorized =
    expected.length === received.length &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(received));
  if (!authorized) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const supabase = createAdminClient();
  const { data: reminders, error } = await supabase.rpc("claim_due_reminders", { p_limit: 100 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!reminders?.length) return NextResponse.json({ sent: 0 });

  const userIds = [...new Set(reminders.map((r: { user_id: string }) => r.user_id))];
  const { data: subs } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", userIds);

  let sent = 0;
  const gone: string[] = [];
  for (const r of reminders as Array<{
    id: string;
    user_id: string;
    title: string;
    body: string | null;
    url: string | null;
  }>) {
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
