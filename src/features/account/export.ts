import "server-only";
import type { LocalDate } from "@/lib/dates";
import type { createClient } from "@/lib/supabase/server";

type Server = Awaited<ReturnType<typeof createClient>>;

/** Le plafond de lignes de l'API (`max_rows`) : au-delà, on lit page par page. */
export const PAGE_SIZE = 1000;

/**
 * Colonnes exportées par table. Jamais `user_id` (c'est toujours le compte qui
 * exporte) ni l'adresse et les clés d'un appareil de notification : elles
 * permettent d'écrire sur l'appareil et ne disent rien à la personne. Pas non plus la clé
 * publique d'un appareil qui ouvre le journal.
 */
export const EXPORTED = {
  tasks:
    "id, title, notes, due_date, due_time, is_priority, completed_at, position, created_at, updated_at",
  habits:
    "id, name, icon, color, target_per_day, unit, days_of_week, metric, position, archived_at, created_at",
  habit_logs: "id, habit_id, log_date, value, target, created_at",
  garden_blooms: "bloomed_on",
  routines: "id, name, moment, icon, scheduled_time, days_of_week, position, created_at",
  routine_steps: "id, routine_id, title, description, duration_minutes, opens, position",
  routine_completions: "id, routine_id, completed_on, steps_done",
  universes: "id, name, tagline, accent, illustration, cover_id, position, created_at",
  universe_items: "id, universe_id, routine_id, habit_id, inspiration_id, created_at",
  inspirations: "id, width, height, quote, author, is_favorite, created_at",
  workouts: "id, workout_date, kind, duration_minutes, feeling, note, created_at, updated_at",
  workout_sets: "id, workout_id, position, exercise, sets, reps, weight_kg",
  recipes: "id, title, ingredients, preparation, is_favorite, created_at, updated_at",
  meal_plans: "id, plan_date, slot, title, recipe_id, created_at",
  shopping_items: "id, label, aisle, checked_at, created_at",
  chores: "id, title, every, last_done_on, created_at",
  grimoire_favorites: "page, created_at",
  grimoire_notes: "page, content, created_at, updated_at",
  tarot_draws: "draw_date, card, created_at",
  daily_checkins: "id, checkin_date, mood, energy, sleep_minutes, updated_at",
  journal_entries:
    "id, entry_type, entry_date, title, content, answers, keywords, mood, is_favorite, created_at, updated_at",
  journal_photos: "id, entry_id, width, height, created_at",
  journal_passkeys: "device, created_at",
  reminders:
    "id, title, body, kind, moon_phase, fire_at, time_of_day, days_of_week, interval_minutes, window_start, window_end, timezone, enabled, source_type, source_id, next_fire_at, last_sent_at, created_at",
  push_subscriptions: "user_agent, created_at, last_success_at",
} as const;

export type ExportedTable = keyof typeof EXPORTED;
type Row = Record<string, unknown>;

/** Lit toutes les lignes du compte (RLS), dans un ordre stable, page par page. */
async function readAll(supabase: Server, table: ExportedTable): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(table)
      .select(EXPORTED[table])
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const page = data as unknown as Row[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

export type BloomExport = {
  format: "bloom-export";
  version: 1;
  exportedAt: string;
  account: { email: string };
  profile: Row | null;
  tasks: Row[];
  habits: Row[];
  habitLogs: Row[];
  /** Journées écloses du Jardin Bloom. */
  gardenBlooms: Row[];
  routines: Row[];
  routineSteps: Row[];
  routineCompletions: Row[];
  universes: Row[];
  /** Ce que chaque univers rassemble : une routine, une habitude ou une inspiration par ligne. */
  universeItems: Row[];
  /** Images et citations. Les images sont ajoutées à l'archive (`inspirations/<id>.jpg`). */
  inspirations: Row[];
  /** Séances de sport, et leurs exercices. */
  workouts: Row[];
  workoutSets: Row[];
  /** La maison : recettes, repas prévus, courses et ménage. */
  recipes: Row[];
  mealPlans: Row[];
  shoppingItems: Row[];
  chores: Row[];
  /** Le grimoire : fiches marquées et notes. */
  grimoireFavorites: Row[];
  grimoireNotes: Row[];
  /** Cartes de tarot du jour. */
  tarotDraws: Row[];
  dailyCheckins: Row[];
  journalEntries: Row[];
  /** Les images elles-mêmes sont ajoutées à l'archive par l'écran (`photos/<id>.jpg`). */
  journalPhotos: Row[];
  /** Appareils qui ouvrent le journal par Face ID ou empreinte. */
  journalDevices: Row[];
  reminders: Row[];
  notificationDevices: Row[];
};

/** Tout ce que Bloom garde du compte connecté, lu avec ses propres droits. */
export async function buildExport(
  supabase: Server,
  account: { email: string },
  now: Date = new Date(),
): Promise<BloomExport> {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select(
      "display_name, theme, auto_night, timezone, birth_date, city, city_lat, city_lon, journal_lock, created_at, updated_at",
    )
    .maybeSingle();
  if (error) throw error;

  const [
    tasks,
    habits,
    habitLogs,
    gardenBlooms,
    routines,
    routineSteps,
    routineCompletions,
    universes,
    universeItems,
    inspirations,
    workouts,
    workoutSets,
    recipes,
    mealPlans,
    shoppingItems,
    chores,
    grimoireFavorites,
    grimoireNotes,
    tarotDraws,
    dailyCheckins,
    journalEntries,
    journalPhotos,
    journalDevices,
    reminders,
    notificationDevices,
  ] = await Promise.all(
    (Object.keys(EXPORTED) as ExportedTable[]).map((table) => readAll(supabase, table)),
  );

  return {
    format: "bloom-export",
    version: 1,
    exportedAt: now.toISOString(),
    account: { email: account.email },
    profile,
    tasks,
    habits,
    habitLogs,
    gardenBlooms,
    routines,
    routineSteps,
    routineCompletions,
    universes,
    universeItems,
    inspirations,
    workouts,
    workoutSets,
    recipes,
    mealPlans,
    shoppingItems,
    chores,
    grimoireFavorites,
    grimoireNotes,
    tarotDraws,
    dailyCheckins,
    journalEntries,
    journalPhotos,
    journalDevices,
    reminders,
    notificationDevices,
  };
}

/** `bloom-export-2026-12-21.json`, à la date locale de la personne. */
export function exportFileName(today: LocalDate): string {
  return `bloom-export-${today}.json`;
}
