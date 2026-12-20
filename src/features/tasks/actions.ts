"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import { ToggleTaskSchema } from "./schemas";

export const toggleTask = authedAction(ToggleTaskSchema, async ({ id, done }, context) => {
  const { data, error } = await context.supabase
    .from("tasks")
    .update({ completed_at: done ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("user_id", context.userId)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ActionError("Cette tâche n'existe plus.");
  refresh();
});
