import "server-only";
import { requireUser } from "@/lib/auth/session";
import { AISLES, type Aisle } from "./aisles";
import type { ShoppingItem } from "./schemas";

/** La liste entière, du plus ancien au plus récent. */
export async function getShopping(): Promise<ShoppingItem[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("shopping_items")
    .select("id, label, aisle, checked_at, created_at")
    .eq("user_id", userId)
    .order("created_at")
    .order("id");
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    label: row.label,
    aisle: AISLES.find((aisle): aisle is Aisle => aisle === row.aisle) ?? "autre",
    checkedAt: row.checked_at,
    createdAt: row.created_at,
  }));
}
