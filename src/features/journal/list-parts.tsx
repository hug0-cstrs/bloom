"use client";

import { PenLineIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { succeeds } from "@/lib/notify";
import { restoreEntry } from "./actions";
import { listDrafts } from "./drafts";
import type { EntryType } from "./entry-types";
import { newEntryPath } from "./logic";
import { sendDraft } from "./session";
import { getLastDeleted, setLastDeleted, subscribeToTrash } from "./trash";

export function NewEntryButton({ type = "note" }: { type?: EntryType }) {
  const router = useRouter();
  return (
    <Button size="lg" className="w-full lg:w-auto" onClick={() => router.push(newEntryPath(type))}>
      <PenLineIcon data-icon="inline-start" />
      Écrire une page
    </Button>
  );
}

const UNDO_MS = 10_000;

/** « Annuler » après une suppression, en tête de liste : rien n'est recouvert. */
export function UndoDelete() {
  const [pending, startRestoring] = useTransition();
  const entry = useSyncExternalStore(subscribeToTrash, getLastDeleted, () => null);

  useEffect(() => {
    if (!entry || pending) return;
    const timer = setTimeout(() => setLastDeleted(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [entry, pending]);

  function restore() {
    if (!entry) return;
    startRestoring(async () => {
      if (await succeeds(restoreEntry(entry))) setLastDeleted(null);
    });
  }

  return (
    <div className="flex items-center justify-between gap-3 text-sm not-empty:mb-4">
      <p role="status" className="text-muted-foreground">
        {entry && "Page supprimée."}
      </p>
      {entry && (
        <Button variant="secondary" size="sm" disabled={pending} onClick={restore}>
          Annuler
        </Button>
      )}
    </div>
  );
}

/** Envoie les pages écrites hors connexion et restées sur l'appareil. */
export function UnsentPages({ owner }: { owner: string }) {
  const [waiting, setWaiting] = useState(0);

  useEffect(() => {
    let active = true;
    let sending = false;

    async function send() {
      if (sending) return;
      sending = true;
      for (const draft of listDrafts(owner)) {
        if (active) await sendDraft(owner, draft);
      }
      sending = false;
      if (active) setWaiting(listDrafts(owner).length);
    }

    void send();
    window.addEventListener("online", send);
    return () => {
      active = false;
      window.removeEventListener("online", send);
    };
  }, [owner]);

  return (
    <p role="status" className="mb-4 text-sm text-muted-foreground empty:hidden">
      {waiting > 0 &&
        (waiting === 1
          ? "Une page attend sur cet appareil. Elle partira dès que la connexion revient."
          : `${waiting} pages attendent sur cet appareil. Elles partiront dès que la connexion revient.`)}
    </p>
  );
}
