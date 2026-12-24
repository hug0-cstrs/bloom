import { createHash, timingSafeEqual } from "node:crypto";
import { after, NextResponse } from "next/server";
import { getCronSecret } from "@/lib/env.server";
import { logError } from "@/lib/log";
import { deliveryReport, mapLimit, sendPush } from "@/lib/push/server";
import { removeOrphanPhotos } from "@/features/journal/photo-store";
import { notificationTitle, reminderUrl } from "@/features/reminders/logic";
import { createAdminClient } from "@/lib/supabase/admin";

/** Envois simultanés au plus : assez pour tenir la minute, sans rafale vers les services push. */
const PARALLEL_SENDS = 10;

/** Minute de chaque heure où passe aussi le nettoyage des photos : aucune autre horloge à régler. */
const CLEANUP_MINUTE = 17;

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
  // Battement : prouve à `/api/reminders/health` que pg_cron appelle toujours.
  const { error: beatError } = await supabase.rpc("record_heartbeat", { p_name: "dispatch" });
  if (beatError) logError("Recording the dispatch heartbeat failed", beatError);

  // Après la réponse : un rappel n'attend jamais le nettoyage.
  if (new Date().getUTCMinutes() === CLEANUP_MINUTE) {
    after(() =>
      removeOrphanPhotos(supabase).catch((cleanupError: unknown) =>
        logError("Removing orphan photos failed", cleanupError),
      ),
    );
  }

  const { data: reminders, error } = await supabase.rpc("claim_due_reminders", { p_limit: 100 });
  if (error) {
    logError("Claiming reminders failed", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
  if (!reminders?.length) return NextResponse.json({ sent: 0 });

  const userIds = [...new Set(reminders.map((r) => r.user_id))];
  const { data: subs, error: subsError } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", userIds);
  if (subsError) {
    logError("Loading push subscriptions failed", subsError);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }

  // Un rappel lié porte le nom actuel de son objet, même renommé depuis.
  const linked = (type: "routine" | "habit" | "task") =>
    reminders.flatMap((r) => (r.source_type === type && r.source_id ? [r.source_id] : []));
  const [routines, habits, tasks] = await Promise.all([
    supabase.from("routines").select("id, name").in("id", linked("routine")),
    supabase.from("habits").select("id, name").in("id", linked("habit")),
    supabase.from("tasks").select("id, name:title").in("id", linked("task")),
  ]);
  const names = new Map(
    [...(routines.data ?? []), ...(habits.data ?? []), ...(tasks.data ?? [])].map((row) => [
      row.id,
      row.name,
    ]),
  );

  const deliveries = reminders.flatMap((r) =>
    subs
      .filter((s) => s.user_id === r.user_id)
      .map((s) => ({
        subscriptionId: s.id,
        send: () =>
          sendPush(s, {
            title: notificationTitle((r.source_id && names.get(r.source_id)) || r.title),
            body: r.body ?? undefined,
            url: reminderUrl(r),
            tag: `reminder-${r.id}`,
          }),
      })),
  );
  const results = await mapLimit(deliveries, PARALLEL_SENDS, async ({ subscriptionId, send }) => ({
    subscriptionId,
    result: await send(),
  }));
  const report = deliveryReport(results);

  if (report.gone.length) {
    const { error: goneError } = await supabase
      .from("push_subscriptions")
      .delete()
      .in("id", report.gone);
    if (goneError) logError("Removing expired subscriptions failed", goneError);
  }
  const { data: removed, error: recordError } = await supabase.rpc("record_push_results", {
    p_succeeded: report.succeeded,
    p_failed: report.failed,
  });
  if (recordError) logError("Recording push results failed", recordError);

  return NextResponse.json({
    sent: report.sent,
    failed: report.failed.length,
    cleaned: report.gone.length + (removed ?? 0),
  });
}
