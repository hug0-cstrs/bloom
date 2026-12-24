"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { OFFLINE } from "@/lib/notify";
import { deleteReminder, saveReminder } from "./actions";
import { describeSchedule } from "./logic";
import { ReminderEditor } from "./reminder-editor";
import type { Reminder } from "./schemas";

/** `linked` : le rappel porte le nom de sa routine, de son habitude ou de sa tâche. */
export type SheetReminder = Reminder & { linked?: boolean };

/** Modifier ou supprimer un rappel existant. */
function ReminderPanel({ reminder, onDone }: { reminder: SheetReminder; onDone: () => void }) {
  const { id, title, schedule, linked = false } = reminder;
  const [error, setError] = useState("");
  const [pending, startRemoving] = useTransition();

  function remove() {
    setError("");
    startRemoving(async () => {
      const result = await deleteReminder({ id }).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast("Rappel supprimé.");
      onDone();
    });
  }

  return (
    <div className="space-y-5 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6">
      <div>
        <DrawerTitle>{linked ? title : "Modifier le rappel"}</DrawerTitle>
        <DrawerDescription>{describeSchedule(schedule)}</DrawerDescription>
      </div>
      <ReminderEditor
        initial={schedule}
        initialTitle={title}
        withTitle={!linked}
        submitLabel="Enregistrer"
        onSubmit={async (nextTitle, nextSchedule) => {
          const result = await saveReminder({
            id,
            title: linked ? "" : nextTitle,
            source: null,
            schedule: nextSchedule,
          }).catch(() => null);
          if (!result?.ok) return result?.error ?? OFFLINE;
          onDone();
          return null;
        }}
      />
      <div className="space-y-2">
        <p role="alert" className="text-sm text-destructive empty:hidden">
          {error}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          disabled={pending}
          onClick={remove}
          className="w-full text-destructive"
        >
          Supprimer
        </Button>
      </div>
    </div>
  );
}

/**
 * Une seule feuille par liste : `openReminder(rappel)` l'ouvre, `sheet` se place à côté.
 * `opened` : le rappel dont la feuille est ouverte dès l'arrivée, depuis sa notification.
 */
export function useReminderSheet(opened?: SheetReminder) {
  const [open, setOpen] = useState(opened !== undefined);
  // Reste rempli pendant la fermeture, pour que le contenu ne change pas sous les yeux.
  const [reminder, setReminder] = useState(opened);
  return {
    openReminder(next: SheetReminder) {
      setReminder(next);
      setOpen(true);
    },
    sheet: (
      <Drawer showSwipeHandle open={open} onOpenChange={setOpen}>
        <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
          {reminder && <ReminderPanel reminder={reminder} onDone={() => setOpen(false)} />}
        </DrawerContent>
      </Drawer>
    ),
  };
}
