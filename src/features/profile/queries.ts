import "server-only";
import { cache } from "react";
import { requireUser } from "@/lib/auth/session";
import { DEFAULT_TIMEZONE, type LocalDate } from "@/lib/dates";
import { toThemeChoice } from "@/lib/theme-choice";
import { BirthDateSchema, type ProfileStats } from "./schemas";

export const getProfile = cache(async () => {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, theme, auto_night, timezone, city, city_lat, city_lon, journal_lock")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  const { city, city_lat, city_lon } = data ?? {};
  return {
    name: data?.display_name ?? "",
    themeChoice: toThemeChoice(data),
    timeZone: data?.timezone ?? DEFAULT_TIMEZONE,
    /** Le journal demande le mot de passe avant de s'ouvrir (D44). */
    journalLock: data?.journal_lock ?? false,
    /** Ville facultative de la météo, avec sa position arrondie. */
    city:
      city && city_lat != null && city_lon != null
        ? { name: city, latitude: city_lat, longitude: city_lon }
        : null,
  };
});

/** À part de `getProfile`, lu par tous les écrans : seuls le profil et l'astrologie en ont besoin. */
export const getBirthDate = cache(async (): Promise<LocalDate | null> => {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("profiles")
    .select("birth_date")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  // La base accepte des dates que le calcul du ciel ne connaît pas.
  const parsed = BirthDateSchema.safeParse({ birthDate: data?.birth_date ?? null });
  return parsed.success ? parsed.data.birthDate : null;
});

/** Identité du compte. L'adresse vient de Supabase Auth : elle peut avoir un changement en attente. */
export const getAccount = cache(async () => {
  const { supabase, userId } = await requireUser();
  const [{ data: auth, error: authError }, { data: profile, error }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("profiles").select("created_at").eq("id", userId).single(),
  ]);
  if (authError) throw authError;
  if (error) throw error;
  return {
    email: auth.user.email ?? "",
    pendingEmail: auth.user.new_email ?? null,
    memberSince: profile.created_at,
  };
});

export async function getProfileStats(today: LocalDate): Promise<ProfileStats> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("profile_stats", { p_today: today }).maybeSingle();
  if (error) throw error;
  return {
    activeDays: data?.active_days ?? 0,
    streak: data?.streak ?? 0,
    flowers: data?.flowers ?? 0,
  };
}

export type RoutineTime = { id: string; name: string; time: string | null; days: number[] };

export async function getRoutineTimes(): Promise<RoutineTime[]> {
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("routines")
    .select("id, name, scheduled_time, days_of_week")
    .eq("user_id", userId)
    .order("position");
  if (error) throw error;
  return data.map((routine) => ({
    id: routine.id,
    name: routine.name,
    time: routine.scheduled_time?.slice(0, 5) ?? null,
    days: routine.days_of_week,
  }));
}

export async function countActiveReminders(): Promise<number> {
  const { supabase, userId } = await requireUser();
  const { count, error } = await supabase
    .from("reminders")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("enabled", true);
  if (error) throw error;
  return count ?? 0;
}
