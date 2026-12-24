"use client";

import { Suspense, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PICKER } from "@/components/bloom/choice";
import { listReminders } from "@/features/reminders/actions";
import { RemindersField, RemindersSkeleton } from "@/features/reminders/reminders-field";
import { todayLocal } from "@/lib/dates";
import { OFFLINE } from "@/lib/notify";
import { createTask, updateTask } from "./actions";
import { removeTask } from "./remove";
import type { Task, TaskInput } from "./schemas";

/** Tâche à modifier, ou point de départ d'une nouvelle. */
export type TaskDraft = Pick<TaskInput, "dueDate" | "isPriority"> & Partial<Task>;

/**
 * Feuille de création et de modification. `draft` reste rempli pendant la fermeture,
 * pour que son contenu ne change pas sous les yeux.
 */
export function TaskSheet({
  open,
  onOpenChange,
  draft,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: TaskDraft;
}) {
  return (
    <Drawer showSwipeHandle open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <div className="space-y-5 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6">
          <div>
            <DrawerTitle>{draft.id ? "Modifier la tâche" : "Nouvelle tâche"}</DrawerTitle>
            <DrawerDescription>Seul le titre est nécessaire.</DrawerDescription>
          </div>
          <TaskForm draft={draft} onDone={() => onOpenChange(false)} />
          {draft.id && (
            <TaskReminders
              key={draft.id}
              id={draft.id}
              date={draft.dueDate}
              time={draft.dueTime ?? null}
            />
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function TaskForm({ draft, onDone }: { draft: TaskDraft; onDone: () => void }) {
  const { id } = draft;
  const [date, setDate] = useState(draft.dueDate ?? "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const title = text("title");
    if (!title) {
      setError("Donne un titre à ta tâche.");
      return;
    }
    // Une date ou une heure à moitié saisie vaut « vide » : sans ce contrôle, elle serait perdue.
    if (!form.checkValidity()) {
      setError("La date ou l'heure est incomplète.");
      return;
    }
    const task: TaskInput = {
      title,
      notes: text("notes") || null,
      dueDate: text("dueDate") || null,
      dueTime: text("dueTime") || null,
      isPriority: data.get("isPriority") === "on",
    };
    setError("");
    startTransition(async () => {
      const result = await (id ? updateTask({ id, ...task }) : createTask(task)).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      if (!id) toast.success("Tâche ajoutée.");
      onDone();
    });
  }

  function remove(taskId: string) {
    setError("");
    startTransition(async () => {
      const result = await removeTask(taskId);
      if (result?.ok) onDone();
      else setError(result?.error ?? OFFLINE);
    });
  }

  return (
    <form onSubmit={save} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="task-title">Titre</Label>
        <Input
          id="task-title"
          name="title"
          defaultValue={draft.title}
          maxLength={200}
          autoComplete="off"
          enterKeyHint="done"
          aria-describedby="task-error"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="task-date">Date</Label>
          <Input
            id="task-date"
            name="dueDate"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className={PICKER}
          />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="task-time">Heure</Label>
          <Input
            id="task-time"
            name="dueTime"
            type="time"
            defaultValue={draft.dueTime?.slice(0, 5)}
            disabled={!date}
            className={PICKER}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="task-notes">Notes</Label>
        <Textarea
          id="task-notes"
          name="notes"
          defaultValue={draft.notes ?? ""}
          maxLength={5000}
          className="max-h-48"
        />
      </div>
      <label className="flex min-h-11 items-center justify-between gap-4 text-base">
        Prioritaire
        <Switch name="isPriority" defaultChecked={draft.isPriority} />
      </label>
      <p id="task-error" role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <div className="space-y-3">
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Un instant…" : id ? "Enregistrer" : "Ajouter"}
        </Button>
        {id && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={pending}
            onClick={() => remove(id)}
            className="w-full text-destructive"
          >
            Supprimer
          </Button>
        )}
      </div>
    </form>
  );
}

/**
 * Une seule feuille par liste : `openSheet(tâche)` l'ouvre, `sheet` se place à côté.
 * `initiallyOpen` : l'écran arrive avec la feuille ouverte, depuis une notification.
 */
export function useTaskSheet(initial: TaskDraft, initiallyOpen = false) {
  const [open, setOpen] = useState(initiallyOpen);
  const [draft, setDraft] = useState(initial);
  return {
    openSheet(next: TaskDraft) {
      setDraft(next);
      setOpen(true);
    },
    sheet: <TaskSheet open={open} onOpenChange={setOpen} draft={draft} />,
  };
}

/** Rappels d'une tâche existante, chargés à l'ouverture de la feuille. */
function TaskReminders({
  id,
  date,
  time,
}: {
  id: string;
  date: string | null;
  time: string | null;
}) {
  // La promesse vit ici, au-dessus de la frontière Suspense : un composant qui se suspend
  // avant d'être monté perd son état, et recréerait la requête en boucle.
  const [load] = useState(() => listReminders({ type: "task", id }));
  const [today] = useState(() => todayLocal(Intl.DateTimeFormat().resolvedOptions().timeZone));
  return (
    <div className="pt-2">
      <Suspense fallback={<RemindersSkeleton />}>
        <RemindersField
          source={{ type: "task", id }}
          load={load}
          defaults={{
            kind: "once",
            date: date && date >= today ? date : today,
            time: time?.slice(0, 5) ?? "09:00",
          }}
        />
      </Suspense>
    </div>
  );
}
