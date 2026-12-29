import type { ActionResult } from "@/lib/actions";
import type { LocalDate } from "@/lib/dates";
import { saveEntry } from "./actions";
import { createAutosaver, type SaveStatus } from "@/lib/autosaver";
import { clearDraft, settleDraft, writeDraft, type Draft } from "./drafts";
import { isBlank, sameText, type EntryText } from "./logic";

/** Envoie un brouillon, puis l'efface de l'appareil. `null` : pas de connexion. */
export async function sendDraft(owner: string, draft: Draft): Promise<ActionResult | null> {
  const { id, date, text } = draft;
  const result = await saveEntry({ owner, id, date, ...text }).catch(() => null);
  if (result?.ok) settleDraft(owner, draft);
  return result;
}

export type EntrySession = ReturnType<typeof createEntrySession>;

/**
 * Une page ouverte : chaque frappe est gardée sur l'appareil, puis enregistrée après une courte
 * pause. Une page neuve restée blanche, ou comme à l'ouverture, n'est jamais créée.
 */
export function createEntrySession({
  owner,
  id,
  date,
  exists,
  initial,
  draft,
  onStatus,
  onSaved,
  onError,
}: {
  owner: string;
  id: string;
  date: LocalDate;
  /** La page est déjà enregistrée. */
  exists: boolean;
  /** Ce que l'écran montre à l'ouverture. */
  initial: EntryText;
  /** Texte retrouvé sur l'appareil, à envoyer à l'ouverture. */
  draft: EntryText | null;
  onStatus: (status: SaveStatus) => void;
  onSaved: (text: EntryText) => void;
  /** `null` : pas de connexion, ou plus d'erreur. */
  onError: (message: string | null) => void;
}) {
  // Un envoi sans réponse a pu créer la page : la vider doit alors être enregistré aussi.
  let maybeCreated = exists;
  let created = exists;
  let latest = initial;
  const unwritten = (text: EntryText) =>
    !maybeCreated && (isBlank(text) || (!draft && sameText(text, initial)));

  const autosaver = createAutosaver<EntryText>(
    async (text) => {
      if (unwritten(text)) return true;
      maybeCreated = true;
      const result = await sendDraft(owner, { id, date, text });
      onError(result && !result.ok ? result.error : null);
      if (!result?.ok) return false;
      created = true;
      onSaved(text);
      return true;
    },
    onStatus,
    draft,
  );

  return {
    change(text: EntryText) {
      latest = text;
      if (unwritten(text)) clearDraft(owner, id);
      else writeDraft(owner, { id, date, text });
      autosaver.change(text);
    },
    /**
     * Avant une première photo : une page neuve est enregistrée tout de suite, même blanche.
     * `false` : elle n'a pas pu l'être.
     */
    async create(): Promise<boolean> {
      if (created) return true;
      maybeCreated = true;
      autosaver.change(latest);
      await autosaver.flush();
      return created;
    },
    flush: autosaver.flush,
    resume: autosaver.resume,
    stop: autosaver.stop,
    /** Avant une suppression : plus aucun envoi, le brouillon reste. */
    cancel: autosaver.cancel,
    /** Après une suppression. */
    forget: () => clearDraft(owner, id),
  };
}
