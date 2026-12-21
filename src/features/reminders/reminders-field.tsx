"use client";

import { cn } from "cn";
import { BellPlusIcon, Trash2Icon } from "lucide-react";
import { use, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import type { ActionResult } from "@/lib/actions";
import { OFFLINE, reportFailure } from "@/lib/notify";
import { deleteReminder, saveReminder, setReminderEnabled } from "./actions";
import { describeSchedule, MAX_REMINDERS_PER_SOURCE } from "./logic";
import { ReminderEditor } from "./reminder-editor";
import type { Reminder, ReminderSource, Schedule } from "./schemas";

/**
 * Rappels d'une routine, d'une habitude ou d'une tâche. Chaque changement est
 * enregistré tout de suite, sans attendre le formulaire de l'objet.
 */
export function RemindersField({
  source,
  load,
  defaults,
}: {
  source: ReminderSource;
  load: Promise<ActionResult<Reminder[]>>;
  /** Proposition de départ d'un nouveau rappel. */
  defaults: Schedule;
}) {
  const headingId = useId();
  const loaded = use(load);
  const [list, setList] = useState(loaded.ok ? loaded.data : []);
  /** `"new"` : ajout en cours ; sinon l'identifiant du rappel modifié. */
  const [editing, setEditing] = useState<string | null>(null);
  const full = list.length >= MAX_REMINDERS_PER_SOURCE;

  async function submit(id: string | undefined, schedule: Schedule) {
    const result = await saveReminder({ id, title: "", source, schedule }).catch(() => null);
    if (!result?.ok) return result?.error ?? OFFLINE;
    setList((current) =>
      id ? current.map((item) => (item.id === id ? result.data : item)) : [...current, result.data],
    );
    setEditing(null);
    return null;
  }

  async function toggle(reminder: Reminder, enabled: boolean) {
    setList((current) =>
      current.map((item) => (item.id === reminder.id ? { ...item, enabled } : item)),
    );
    const result = await setReminderEnabled({ id: reminder.id, enabled }).catch(() => null);
    if (!result?.ok) {
      reportFailure(result);
      setList((current) =>
        current.map((item) => (item.id === reminder.id ? { ...item, enabled: !enabled } : item)),
      );
    }
  }

  async function remove(reminder: Reminder) {
    const index = list.findIndex((item) => item.id === reminder.id);
    setList((current) => current.filter((item) => item.id !== reminder.id));
    const result = await deleteReminder({ id: reminder.id }).catch(() => null);
    if (!result?.ok) {
      reportFailure(result);
      setList((current) => [...current.slice(0, index), reminder, ...current.slice(index)]);
    }
  }

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div>
        <h2 id={headingId} className="font-sans text-[0.9375rem] font-semibold">
          Me le rappeler
        </h2>
        <p className="text-sm text-muted-foreground">
          {loaded.ok
            ? "Une notification douce, au moment choisi."
            : "Tes rappels n'ont pas pu être chargés."}
        </p>
      </div>

      {list.length > 0 && (
        <ul className="divide-y divide-border/60 rounded-3xl border border-border/60 bg-card">
          {list.map((reminder) => {
            const label = describeSchedule(reminder.schedule);
            return (
              <li key={reminder.id} className="px-4 py-2">
                {editing === reminder.id ? (
                  <div className="py-3">
                    <ReminderEditor
                      initial={reminder.schedule}
                      submitLabel="Enregistrer"
                      onSubmit={(_, schedule) => submit(reminder.id, schedule)}
                      onCancel={() => setEditing(null)}
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(reminder.id)}
                      aria-label={`Modifier le rappel : ${label}`}
                      className={cn(
                        "min-h-11 flex-1 rounded-xl text-left text-[0.9375rem]",
                        !reminder.enabled && "text-muted-foreground",
                      )}
                    >
                      {label}
                    </button>
                    <Switch
                      checked={reminder.enabled}
                      onCheckedChange={(enabled) => toggle(reminder, enabled)}
                      aria-label={`Activer le rappel : ${label}`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Supprimer le rappel : ${label}`}
                      onClick={() => remove(reminder)}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {editing === "new" ? (
        <div className="rounded-3xl border border-border/60 bg-card p-4">
          <ReminderEditor
            initial={defaults}
            submitLabel="Ajouter"
            onSubmit={(_, schedule) => submit(undefined, schedule)}
            onCancel={() => setEditing(null)}
          />
        </div>
      ) : full ? (
        <p className="text-sm text-muted-foreground">
          {MAX_REMINDERS_PER_SOURCE} rappels au plus : retires-en un pour en ajouter un autre.
        </p>
      ) : (
        loaded.ok && (
          <Button type="button" variant="outline" onClick={() => setEditing("new")}>
            <BellPlusIcon aria-hidden="true" />
            Ajouter un rappel
          </Button>
        )
      )}
    </section>
  );
}

export function RemindersSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-3">
      <Skeleton className="h-5 w-36" />
      <Skeleton className="h-11 w-44 rounded-full" />
    </div>
  );
}
