import "server-only";
import { requireUser } from "@/lib/auth/session";
import { EVERY, type Chore, type Every } from "./logic";

/** Toutes les tâches de la maison, de la plus ancienne à la plus récente. */
export async function getChores(): Promise<Chore[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("chores")
    .select("id, title, every, last_done_on, created_at")
    .eq("user_id", userId)
    .order("created_at")
    .order("id");
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    every: EVERY.find((every): every is Every => every === row.every) ?? "semaine",
    lastDoneOn: row.last_done_on,
    createdAt: row.created_at,
  }));
}
