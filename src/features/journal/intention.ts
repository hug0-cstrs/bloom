import "server-only";
import { createHash } from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import type { LocalDate } from "@/lib/dates";

/**
 * Identifiant de la page d'intentions d'une journée : toujours le même pour ce compte et ce jour,
 * il n'y en a donc jamais deux. UUID version 8, réservée aux identifiants calculés.
 */
export function intentionId(userId: string, date: LocalDate): string {
  const bytes = createHash("sha256").update(`bloom:intention:${userId}:${date}`).digest();
  bytes[6] = (bytes[6]! & 0x0f) | 0x80;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}

/**
 * La page existe-t-elle ? Permis journal fermé : rien de son contenu n'est lu. Sans cette question,
 * écrire à l'aveugle remplacerait des intentions déjà gardées.
 */
export async function hasIntention(id: string): Promise<boolean> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("journal_entries")
    .select("id")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}
