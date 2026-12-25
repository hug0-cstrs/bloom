import { useEffect, useState, useSyncExternalStore } from "react";
import type { LocalDate } from "@/lib/dates";
import type { SaveStatus } from "./autosaver";
import { readDraft, type Draft } from "./drafts";
import { sameText, type EntryText } from "./logic";
import { createEntrySession } from "./session";

const noop = () => () => undefined;

/** Le brouillon n'est connu que de l'appareil : lu une seule fois, à l'ouverture. */
export function useDraft(owner: string, id: string): Draft | null {
  const [readOnce] = useState(() => {
    let read: { draft: Draft | null } | undefined;
    return () => (read ??= { draft: readDraft(owner, id) }).draft;
  });
  return useSyncExternalStore(noop, readOnce, () => null);
}

/** Le texte d'une page ouverte, enregistré tout seul. */
export function useEntry({
  owner,
  id,
  date,
  saved,
  exists,
  draft,
}: {
  owner: string;
  id: string;
  date: LocalDate;
  /** Ce qui est enregistré ; une page neuve est blanche. */
  saved: EntryText;
  exists: boolean;
  draft: Draft | null;
}) {
  const [text, setText] = useState(draft?.text ?? saved);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  /** Dernier texte que l'on sait enregistré. */
  const [synced, setSynced] = useState(saved);
  const [session] = useState(() =>
    createEntrySession({
      owner,
      id,
      date: draft?.date ?? date,
      exists,
      initial: draft?.text ?? saved,
      draft: draft?.text ?? null,
      onStatus: setStatus,
      onSaved: setSynced,
      onError: setError,
    }),
  );

  // Modifiée ailleurs : la page suit, sauf si quelque chose est en train de s'écrire ici.
  const [seen, setSeen] = useState(saved);
  if (!sameText(saved, seen)) {
    setSeen(saved);
    if (sameText(text, synced)) {
      setText(saved);
      setSynced(saved);
    }
  }

  useEffect(() => {
    const flush = () => void session.flush();
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    session.resume();
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", flushWhenHidden);
      void session.stop();
    };
  }, [session]);

  function change(next: EntryText) {
    setText(next);
    session.change(next);
  }

  return { text, status, error, session, change };
}
