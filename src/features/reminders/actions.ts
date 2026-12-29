"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction, type ActionContext } from "@/lib/actions";
import {
  formatClock,
  formatDays,
  formatEvery,
  isPast,
  MOON_MESSAGES,
  notificationTitle,
  REMINDER_COLUMNS,
  scheduleColumns,
  toReminder,
  SOURCE_BODIES,
} from "./logic";
import {
  ListRemindersSchema,
  LUNAR_PHASES,
  MoonRemindersSchema,
  NoInputSchema,
  ReminderIdSchema,
  SaveReminderSchema,
  StarterChoiceSchema,
  ToggleReminderSchema,
  type Reminder,
  type ReminderSource,
  type Schedule,
  type StarterKey,
  type StarterReminder,
} from "./schemas";

const GONE = "Ce rappel n'existe plus.";
const SOURCE_GONE = "Cet élément n'existe plus.";
const TOO_MANY =
  "Tu as atteint le nombre maximum de rappels. Retires-en un pour en ajouter un autre.";

async function timeZoneOf({ supabase, userId }: ActionContext): Promise<string> {
  const { data, error } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", userId)
    .single();
  if (error) throw error;
  return data.timezone;
}

/** Nom de l'objet rappelé : il sert de titre et prouve qu'il appartient au compte. */
async function sourceName({ supabase, userId }: ActionContext, source: ReminderSource) {
  const query =
    source.type === "task"
      ? supabase.from("tasks").select("name:title").eq("id", source.id).eq("user_id", userId)
      : supabase
          .from(source.type === "habit" ? "habits" : "routines")
          .select("name")
          .eq("id", source.id)
          .eq("user_id", userId);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (!data) throw new ActionError(SOURCE_GONE);
  return data.name;
}

/** Erreurs de la base qu'on sait expliquer. */
function explain(error: { code?: string }): never {
  if (error.code === "54000") throw new ActionError(TOO_MANY);
  if (error.code === "23503") throw new ActionError(SOURCE_GONE);
  throw error;
}

export const saveReminder = authedAction(
  SaveReminderSchema,
  async ({ id, title, source, schedule }, context): Promise<Reminder> => {
    const { supabase, userId } = context;
    const timeZone = await timeZoneOf(context);
    if (isPast(schedule, timeZone)) throw new ActionError("Choisis un moment à venir.");
    const columns = { ...scheduleColumns(schedule, timeZone), timezone: timeZone };

    if (id) {
      const current = await supabase
        .from("reminders")
        .select("source_id")
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();
      if (current.error) throw current.error;
      if (!current.data) throw new ActionError(GONE);
      // Un rappel libre garde le titre choisi ; un rappel lié suit son objet.
      const free = current.data.source_id === null;
      if (free && !title) throw new ActionError("Donne un titre à ton rappel.");
      const { data, error } = await supabase
        .from("reminders")
        .update({ ...columns, ...(free && { title }) })
        .eq("id", id)
        .eq("user_id", userId)
        .select(REMINDER_COLUMNS)
        .maybeSingle();
      if (error) explain(error);
      if (!data) throw new ActionError(GONE);
      refresh();
      return toReminder(data, timeZone);
    }

    if (!source && !title) throw new ActionError("Donne un titre à ton rappel.");
    const name = source ? await sourceName(context, source) : title;
    const { data, error } = await supabase
      .from("reminders")
      .insert({
        ...columns,
        user_id: userId,
        title: notificationTitle(name),
        body: SOURCE_BODIES[source?.type ?? "free"],
        source_type: source?.type ?? null,
        source_id: source?.id ?? null,
      })
      .select(REMINDER_COLUMNS)
      .single();
    if (error) explain(error);
    refresh();
    return toReminder(data, timeZone);
  },
);

export const listReminders = authedAction(
  ListRemindersSchema,
  async (source, context): Promise<Reminder[]> => {
    const timeZone = await timeZoneOf(context);
    const { data, error } = await context.supabase
      .from("reminders")
      .select(REMINDER_COLUMNS)
      .eq("user_id", context.userId)
      .eq("source_type", source.type)
      .eq("source_id", source.id)
      .order("created_at");
    if (error) throw error;
    return data.map((row) => toReminder(row, timeZone));
  },
);

export const setReminderEnabled = authedAction(
  ToggleReminderSchema,
  async ({ id, enabled }, { supabase, userId }) => {
    const { data, error } = await supabase
      .from("reminders")
      .update({ enabled })
      .eq("id", id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ActionError(GONE);
    refresh();
  },
);

export const deleteReminder = authedAction(
  ReminderIdSchema,
  async ({ id }, { supabase, userId }) => {
    const { error } = await supabase.from("reminders").delete().eq("id", id).eq("user_id", userId);
    if (error) throw error;
    refresh();
  },
);

/**
 * Règle les deux rappels de lune d'un coup. Un rappel éteint garde sa ligne et son heure ;
 * il n'est créé qu'au premier allumage. Rejouer ne crée pas de doublon.
 */
export const saveMoonReminders = authedAction(
  MoonRemindersSchema,
  async ({ phases, time }, context) => {
    const { supabase, userId } = context;
    const timezone = await timeZoneOf(context);
    for (const phase of LUNAR_PHASES) {
      const enabled = phases.includes(phase);
      const change = async () => {
        const { data, error } = await supabase
          .from("reminders")
          .update({ enabled, time_of_day: time, timezone })
          .eq("user_id", userId)
          .eq("moon_phase", phase)
          .select("id");
        if (error) throw error;
        return data.length > 0;
      };
      if ((await change()) || !enabled) continue;
      const { error } = await supabase.from("reminders").insert({
        ...MOON_MESSAGES[phase],
        user_id: userId,
        kind: "lunar",
        moon_phase: phase,
        time_of_day: time,
        timezone,
      });
      // Créé entre-temps depuis un autre appareil : il prend ce réglage.
      if (error?.code === "23505") await change();
      else if (error) explain(error);
    }
    refresh();
  },
);

type Starter = StarterReminder & { source: ReminderSource; schedule: Schedule };

/**
 * Les rappels de départ possibles : la première routine du matin et l'habitude de l'eau,
 * relues côté serveur. Un objet qui a déjà un rappel n'est pas reproposé.
 */
async function starters({ supabase, userId }: ActionContext): Promise<Starter[]> {
  const [routine, water] = await Promise.all([
    supabase
      .from("routines")
      .select("id, name, scheduled_time, days_of_week")
      .eq("user_id", userId)
      .eq("moment", "matin")
      .order("position")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("habits")
      .select("id, name, target_per_day, unit, days_of_week")
      .eq("user_id", userId)
      .eq("metric", "water")
      .is("archived_at", null)
      .maybeSingle(),
  ]);
  if (routine.error) throw routine.error;
  if (water.error) throw water.error;

  const found: Starter[] = [];
  if (routine.data) {
    const time = routine.data.scheduled_time?.slice(0, 5) ?? "07:30";
    const days = routine.data.days_of_week;
    found.push({
      key: "morning",
      name: routine.data.name,
      detail: `${formatClock(time)} · ${formatDays(days)}`,
      source: { type: "routine", id: routine.data.id },
      schedule: { kind: "recurring", time, days },
    });
  }
  if (water.data) {
    const days = water.data.days_of_week;
    found.push({
      key: "water",
      name: water.data.name,
      detail: `Toutes les ${formatEvery(120)} · ${water.data.target_per_day} ${water.data.unit}`,
      source: { type: "habit", id: water.data.id },
      schedule: { kind: "interval", every: 120, start: "09:00", end: "19:00", days },
    });
  }
  if (found.length === 0) return found;

  const { data: linked, error } = await supabase
    .from("reminders")
    .select("source_id")
    .eq("user_id", userId)
    .in(
      "source_id",
      found.map((starter) => starter.source.id),
    );
  if (error) throw error;
  const taken = new Set(linked.map((row) => row.source_id));
  return found.filter((starter) => !taken.has(starter.source.id));
}

export const listStarterReminders = authedAction(
  NoInputSchema,
  async (_input, context): Promise<StarterReminder[]> =>
    (await starters(context)).map(({ key, name, detail }) => ({ key, name, detail })),
);

/** Crée les rappels de départ choisis. Rejouer ne crée pas de doublon. */
export const createStarterReminders = authedAction(
  StarterChoiceSchema,
  async ({ keys }, context): Promise<StarterKey[]> => {
    const wanted = new Set(keys);
    const chosen = (await starters(context)).filter((starter) => wanted.has(starter.key));
    if (chosen.length === 0) return [];
    const timeZone = await timeZoneOf(context);
    const { error } = await context.supabase.from("reminders").insert(
      chosen.map(({ name, source, schedule }) => ({
        ...scheduleColumns(schedule, timeZone),
        timezone: timeZone,
        user_id: context.userId,
        title: notificationTitle(name),
        body: SOURCE_BODIES[source.type],
        source_type: source.type,
        source_id: source.id,
      })),
    );
    if (error) explain(error);
    refresh();
    return chosen.map((starter) => starter.key);
  },
);
