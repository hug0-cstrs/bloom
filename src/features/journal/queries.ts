import "server-only";
import { toMoodId, type MoodId } from "@/features/checkins/moods";
import { requireUser } from "@/lib/auth/session";
import type { LocalDate } from "@/lib/dates";
import { toEntryType, type EntryType } from "./entry-types";
import { excerptOf, toEntryText, type EntryText, type Excerpt } from "./logic";

export type JournalEntry = {
  id: string;
  date: LocalDate;
  createdAt: string;
  favorite: boolean;
  text: EntryText;
};

export type EntryPreview = {
  id: string;
  date: LocalDate;
  createdAt: string;
  favorite: boolean;
  type: EntryType;
  excerpt: Excerpt;
  /** Pour une page d'humeur : la météo intérieure de sa journée. */
  mood: MoodId | null;
};

const COLUMNS = "id, entry_type, title, content, answers, entry_date, is_favorite, created_at";

function rowText(row: {
  entry_type: string;
  title: string | null;
  content: string;
  answers: string[];
}): EntryText {
  const { title, content, answers } = row;
  return toEntryText(toEntryType(row.entry_type), { title: title ?? "", content, answers });
}

/** Une page du compte, ou `null` : elle n'existe pas encore, ou plus. */
export async function getEntry(id: string): Promise<JournalEntry | null> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("journal_entries")
    .select(COLUMNS)
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    date: data.entry_date,
    createdAt: data.created_at,
    favorite: data.is_favorite,
    text: rowText(data),
  };
}

/** Les dernières pages. Seul un extrait part vers l'écran. */
export async function getEntries({
  limit,
  favorites,
}: {
  limit: number;
  favorites: boolean;
}): Promise<{ entries: EntryPreview[]; more: boolean }> {
  const { supabase, userId } = await requireUser();
  let query = supabase.from("journal_entries").select(COLUMNS).eq("user_id", userId);
  if (favorites) query = query.eq("is_favorite", true);
  const { data, error } = await query
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    // Une de plus, pour savoir s'il en reste.
    .limit(limit + 1);
  if (error) throw error;

  const rows = data.slice(0, limit);
  const moods = await getMoods(
    rows.filter((row) => row.entry_type === "humeur").map((row) => row.entry_date),
  );
  return {
    more: data.length > limit,
    entries: rows.map((row) => {
      const type = toEntryType(row.entry_type);
      return {
        id: row.id,
        date: row.entry_date,
        createdAt: row.created_at,
        favorite: row.is_favorite,
        type,
        excerpt: excerptOf(rowText(row)),
        mood: type === "humeur" ? (moods.get(row.entry_date) ?? null) : null,
      };
    }),
  };
}

/** L'humeur vit dans le suivi du jour, jamais en double dans le journal (D39). */
async function getMoods(dates: LocalDate[]): Promise<Map<LocalDate, MoodId | null>> {
  if (dates.length === 0) return new Map();
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("daily_checkins")
    .select("checkin_date, mood")
    .eq("user_id", userId)
    .in("checkin_date", [...new Set(dates)]);
  if (error) throw error;
  return new Map(data.map((row) => [row.checkin_date, toMoodId(row.mood)]));
}
