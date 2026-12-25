import "server-only";
import { toMoodId, type MoodId } from "@/features/checkins/moods";
import { getProfile } from "@/features/profile/queries";
import { todayLocal, type LocalDate } from "@/lib/dates";
import { moonOn } from "@/lib/moon";
import { entryDateLabel } from "./date-label";
import type { EntryPreview } from "./entry-card";
import { toEntryType } from "./entry-types";
import type { Filter } from "./list-params";
import { requireOpenJournal } from "./lock";
import { excerptOf, toEntryText, type EntryText } from "./logic";
import { pickMoments, type Moment } from "./moments";
import type { Photo } from "./photos";

export type JournalEntry = {
  id: string;
  date: LocalDate;
  createdAt: string;
  favorite: boolean;
  text: EntryText;
  photos: Photo[];
};

const COLUMNS =
  "id, entry_type, title, content, answers, keywords, entry_date, is_favorite, created_at, photos:journal_photos(id, width, height, created_at)";

type Row = {
  id: string;
  entry_type: string;
  title: string | null;
  content: string;
  answers: string[];
  keywords: string[];
  entry_date: LocalDate;
  is_favorite: boolean;
  created_at: string;
  photos: { id: string; width: number; height: number; created_at: string }[];
};

/** Dans l'ordre où elles ont été ajoutées. */
function rowPhotos({ photos }: Row): Photo[] {
  return photos
    .map(({ created_at, ...photo }) => ({ ...photo, createdAt: created_at }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

function rowText({ entry_type, title, content, answers, keywords }: Row): EntryText {
  return toEntryText(toEntryType(entry_type), {
    title: title ?? "",
    content,
    answers,
    keywords,
  });
}

/** Une page du compte, ou `null` : elle n'existe pas encore, ou plus. */
export async function getEntry(id: string): Promise<JournalEntry | null> {
  const { supabase, userId } = await requireOpenJournal();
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
    photos: rowPhotos(data),
  };
}

type EntryPage = { entries: EntryPreview[]; more: boolean };

/** Les dernières pages. Seul un extrait part vers l'écran. */
export async function getEntries({
  limit,
  filter,
  day,
}: {
  limit: number;
  filter: Filter;
  day: LocalDate | null;
}): Promise<EntryPage> {
  const { supabase, userId } = await requireOpenJournal();
  let query = supabase.from("journal_entries").select(COLUMNS).eq("user_id", userId);
  if (filter === "favoris") query = query.eq("is_favorite", true);
  else if (filter !== "tout") query = query.eq("entry_type", filter);
  if (day) query = query.eq("entry_date", day);
  const { data, error } = await query
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    // Une de plus, pour savoir s'il en reste.
    .limit(limit + 1);
  if (error) throw error;
  return toPage(data, limit);
}

const SEARCH_LIMIT = 50;

/** Les pages qui contiennent tous ces mots, des plus récentes aux plus anciennes. */
export async function findEntries(words: string): Promise<EntryPage> {
  const { supabase } = await requireOpenJournal();
  const { data, error } = await supabase
    .rpc("search_journal", { p_query: words, p_limit: SEARCH_LIMIT + 1 })
    .select(COLUMNS)
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return toPage(data, SEARCH_LIMIT);
}

/** Les pages qui portent ce mot-clé, sans tenir compte des accents ni des majuscules. */
export async function findByKeyword(keyword: string): Promise<EntryPage> {
  const { supabase } = await requireOpenJournal();
  const { data, error } = await supabase
    .rpc("journal_by_keyword", { p_keyword: keyword, p_limit: SEARCH_LIMIT + 1 })
    .select(COLUMNS)
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return toPage(data, SEARCH_LIMIT);
}

/** Les mots-clés du journal, du plus au moins utilisé. */
export async function getKeywords(limit = 100): Promise<string[]> {
  const { supabase } = await requireOpenJournal();
  const { data, error } = await supabase.rpc("journal_keywords", { p_limit: limit });
  if (error) throw error;
  return data.map(({ keyword }) => keyword);
}

async function toPage(data: Row[], limit: number): Promise<EntryPage> {
  const rows = data.slice(0, limit);
  const [{ timeZone }, moods] = await Promise.all([
    getProfile(),
    getMoods(rows.filter((row) => row.entry_type === "humeur").map((row) => row.entry_date)),
  ]);
  const today = todayLocal(timeZone);
  return {
    more: data.length > limit,
    entries: rows.map((row) => {
      const type = toEntryType(row.entry_type);
      const { illumination, waxing } = moonOn(row.entry_date, timeZone);
      return {
        id: row.id,
        type,
        favorite: row.is_favorite,
        dateLabel: entryDateLabel(
          { date: row.entry_date, createdAt: row.created_at },
          today,
          timeZone,
        ),
        moon: { illumination, waxing },
        excerpt: excerptOf(rowText(row)),
        photos: rowPhotos(row).map(({ id }) => id),
        keywords: row.keywords,
        mood: type === "humeur" ? (moods.get(row.entry_date) ?? null) : null,
      };
    }),
  };
}

export type MonthDay = { date: LocalDate; mood: MoodId | null; written: boolean };

/** La météo intérieure de chaque jour, et les jours où une page a été écrite. */
export async function getMonth(days: LocalDate[]): Promise<MonthDay[]> {
  const { supabase, userId } = await requireOpenJournal();
  const [moods, pages] = await Promise.all([
    getMoods(days),
    supabase
      .from("journal_entries")
      .select("entry_date")
      .eq("user_id", userId)
      .gte("entry_date", days[0]!)
      .lte("entry_date", days.at(-1)!),
  ]);
  if (pages.error) throw pages.error;
  const written = new Set(pages.data.map((page) => page.entry_date));
  return days.map((date) => ({
    date,
    mood: moods.get(date) ?? null,
    written: written.has(date),
  }));
}

/** Les moments de ces jours, choisis par le serveur : les autres pages ne partent pas. */
export async function getMoments(days: LocalDate[]): Promise<Moment[]> {
  const { supabase, userId } = await requireOpenJournal();
  const { data, error } = await supabase
    .from("journal_entries")
    .select(COLUMNS)
    .eq("user_id", userId)
    .gte("entry_date", days[0]!)
    .lte("entry_date", days.at(-1)!);
  if (error) throw error;
  return pickMoments(
    data.map((row) => ({
      id: row.id,
      type: toEntryType(row.entry_type),
      favorite: row.is_favorite,
      date: row.entry_date,
      createdAt: row.created_at,
      excerpt: excerptOf(rowText(row)),
    })),
  );
}

/** L'humeur vit dans le suivi du jour, jamais en double dans le journal (D39). */
async function getMoods(dates: LocalDate[]): Promise<Map<LocalDate, MoodId | null>> {
  if (dates.length === 0) return new Map();
  const { supabase, userId } = await requireOpenJournal();
  const { data, error } = await supabase
    .from("daily_checkins")
    .select("checkin_date, mood")
    .eq("user_id", userId)
    .in("checkin_date", [...new Set(dates)]);
  if (error) throw error;
  return new Map(data.map((row) => [row.checkin_date, toMoodId(row.mood)]));
}
