"use client";

import { useState, useSyncExternalStore } from "react";
import { PaperField } from "@/components/bloom/paper-field";
import { SaveLine } from "@/components/bloom/save-line";
import { createAutosaver, type SaveStatus } from "@/lib/autosaver";
import { useAutosave } from "@/lib/use-autosave";
import { saveNote } from "./actions";
import { MAX_NOTE, readNoteDraft, settleNoteDraft, writeNoteDraft } from "./marks";

type NoteProps = {
  owner: string;
  /** « chapitre/fiche ». */
  page: string;
  title: string;
  /** Ce qui est enregistré ; vide sans note. */
  saved: string;
};

const noop = () => () => undefined;

/** Note libre sur une fiche, enregistrée toute seule. */
export function NoteField(props: NoteProps) {
  // Connu de l'appareil seulement : lu une fois, à l'ouverture.
  const [readOnce] = useState(() => {
    let read: { draft: string | null } | undefined;
    return () => (read ??= { draft: readNoteDraft(props.owner, props.page) }).draft;
  });
  const draft = useSyncExternalStore(noop, readOnce, () => null);
  return <Field key={draft === null ? "saved" : "draft"} {...props} draft={draft} />;
}

function Field({ owner, page, title, saved, draft }: NoteProps & { draft: string | null }) {
  const [text, setText] = useState(draft ?? saved);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  /** Dernier texte que l'on sait enregistré. */
  const [synced, setSynced] = useState(saved);
  const [saver] = useState(() =>
    createAutosaver<string>(
      async (content) => {
        const result = await saveNote({ owner, page, content }).catch(() => null);
        setError(result && !result.ok ? result.error : null);
        if (!result?.ok) return false;
        settleNoteDraft(owner, page, content);
        setSynced(content);
        return true;
      },
      setStatus,
      draft,
    ),
  );
  useAutosave(saver);

  // Modifiée ailleurs : le champ suit, sauf si quelque chose est en train de s'écrire ici.
  const [seen, setSeen] = useState(saved);
  if (saved !== seen) {
    setSeen(saved);
    if (text === synced) {
      setText(saved);
      setSynced(saved);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <PaperField
        label={`Ma note : ${title}`}
        value={text}
        onChange={(content) => {
          setText(content);
          writeNoteDraft(owner, page, content);
          saver.change(content);
        }}
        placeholder="Un souvenir, une envie, une idée…"
        maxLength={MAX_NOTE}
        inset="px-4 py-3"
        className="min-h-24 rounded-2xl border border-input bg-background focus-within:border-ring focus-within:ring-2 focus-within:ring-ring"
      />
      <SaveLine status={status} error={error} hidden={false} />
    </div>
  );
}
