"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction, type ActionContext } from "@/lib/actions";
import {
  isPast,
  notificationTitle,
  reminderUrl,
  scheduleColumns,
  scheduleOf,
  SOURCE_BODIES,
} from "./logic";
import {
  ListRemindersSchema,
  ReminderIdSchema,
  SaveReminderSchema,
  ToggleReminderSchema,
  type Reminder,
  type ReminderSource,
} from "./schemas";

const GONE = "Ce rappel n'existe plus.";
const SOURCE_GONE = "Cet élément n'existe plus.";
const TOO_MANY =
  "Tu as atteint le nombre maximum de rappels. Retires-en un pour en ajouter un autre.";

const COLUMNS =
  "id, title, enabled, kind, fire_at, time_of_day, days_of_week, interval_minutes, window_start, window_end, source_type, source_id";

type Row = {
  id: string;
  title: string;
  enabled: boolean;
  kind: string;
  fire_at: string | null;
  time_of_day: string | null;
  days_of_week: number[];
  interval_minutes: number | null;
  window_start: string | null;
  window_end: string | null;
};

const toReminder = (row: Row, timeZone: string): Reminder => ({
  id: row.id,
  title: row.title,
  enabled: row.enabled,
  schedule: scheduleOf(row, timeZone),
});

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
        .select(COLUMNS)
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
        url: reminderUrl(source),
        source_type: source?.type ?? null,
        source_id: source?.id ?? null,
      })
      .select(COLUMNS)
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
      .select(COLUMNS)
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
