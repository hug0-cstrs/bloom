import { NextResponse } from "next/server";
import { buildExport, exportFileName } from "@/features/account/export";
import { isJournalReadable } from "@/features/journal/lock";
import { DEFAULT_TIMEZONE, todayLocal } from "@/lib/dates";
import { logError } from "@/lib/log";
import { allowAttempt } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const PRIVATE = { "Cache-Control": "no-store, private" };

/**
 * Export de toutes les données du compte connecté (droit à la portabilité).
 * Client utilisateur et RLS : jamais la clé secrète. 5 exports par quart d'heure.
 * Rien du contenu n'est journalisé.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  const email = auth?.claims.email;
  if (!userId || typeof email !== "string") {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401, headers: PRIVATE });
  }
  if (!(await allowAttempt(`export:${userId}`, 5))) {
    return NextResponse.json(
      { error: "Trop d'essais d'affilée" },
      { status: 429, headers: PRIVATE },
    );
  }

  try {
    if (!(await isJournalReadable(supabase))) {
      return NextResponse.json({ error: "Journal fermé" }, { status: 423, headers: PRIVATE });
    }
    const data = await buildExport(supabase, { email });
    const timeZone =
      typeof data.profile?.timezone === "string" ? data.profile.timezone : DEFAULT_TIMEZONE;
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        ...PRIVATE,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${exportFileName(todayLocal(timeZone))}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logError("Export failed", error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500, headers: PRIVATE });
  }
}
