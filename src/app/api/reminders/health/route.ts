import { connection, NextResponse } from "next/server";
import { logError } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";

/** pg_cron appelle le dispatch chaque minute : 10 minutes de silence, c'est une panne. */
const MAX_SILENCE_SECONDS = 10 * 60;

/**
 * État des rappels, interrogé chaque heure par `.github/workflows/monitor.yml` (D37).
 * Publique et sans donnée : 200 si le dispatch a tourné récemment, 503 sinon.
 */
export async function GET() {
  // Toujours à la requête : un état figé au build ne dirait rien.
  await connection();
  const supabase = createAdminClient();
  const { data: age, error } = await supabase.rpc("heartbeat_age_seconds", {
    p_name: "dispatch",
  });
  if (error) logError("Reading the dispatch heartbeat failed", error);

  const healthy = !error && age !== null && age <= MAX_SILENCE_SECONDS;
  return NextResponse.json(
    { reminders: healthy ? "ok" : "silent" },
    { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
