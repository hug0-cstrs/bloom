import "server-only";
import { getProfile } from "@/features/profile/queries";
import { requireUser } from "@/lib/auth/session";
import { todayLocal, type LocalDate } from "@/lib/dates";
import { findPage, toFound, type GrimoirePage } from "./library";
import { excerpt } from "./marks";
import type { FoundPage } from "./search";

export async function isFavorite(page: string): Promise<boolean> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("grimoire_favorites")
    .select("id")
    .eq("user_id", userId)
    .eq("page", page)
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}

export async function getNote(page: string): Promise<{ owner: string; content: string }> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("grimoire_notes")
    .select("content")
    .eq("user_id", userId)
    .eq("page", page)
    .maybeSingle();
  if (error) throw error;
  return { owner: userId, content: data?.content ?? "" };
}

/** La carte tirée aujourd'hui, ou `null` tant qu'elle attend. `id` : sa page de journal (D69). */
export async function getDraw(): Promise<{ id: string; page: GrimoirePage } | null> {
  const [{ supabase, userId }, { timeZone }] = await Promise.all([requireUser(), getProfile()]);
  const { data, error } = await supabase
    .from("tarot_draws")
    .select("id, card")
    .eq("user_id", userId)
    .eq("draw_date", todayLocal(timeZone))
    .maybeSingle();
  if (error) throw error;
  const page = data && findPage(data.card);
  return page ? { id: data.id, page } : null;
}

/** La carte d'un tirage du compte, pour sa page de journal. `null` : ce n'est pas un tirage. */
export async function getDrawnCard(
  id: string,
): Promise<{ date: LocalDate; title: string; question: string } | null> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("tarot_draws")
    .select("draw_date, card")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const page = findPage(data.card);
  if (!page?.card) return null;
  return { date: data.draw_date, title: page.title, question: page.card.question };
}

/** Une fiche retirée du grimoire ne s'affiche plus ; sa ligne reste, et part dans l'export. */
const toCards = <Row extends { page: string }>(
  rows: Row[],
  summary?: (row: Row) => string,
): FoundPage[] =>
  rows.flatMap((row) => {
    const page = findPage(row.page);
    return page ? { ...toFound(page), ...(summary && { summary: summary(row) }) } : [];
  });

/** Fiches marquées et fiches annotées, les plus récentes d'abord. */
export async function getMyPages(): Promise<{ favorites: FoundPage[]; notes: FoundPage[] }> {
  const { supabase, userId } = await requireUser();
  const [favorites, notes] = await Promise.all([
    supabase
      .from("grimoire_favorites")
      .select("page")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("grimoire_notes")
      .select("page, content")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false }),
  ]);
  if (favorites.error) throw favorites.error;
  if (notes.error) throw notes.error;
  return {
    favorites: toCards(favorites.data),
    notes: toCards(notes.data, ({ content }) => excerpt(content)),
  };
}
