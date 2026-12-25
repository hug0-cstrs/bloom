import type { LocalDate } from "@/lib/dates";
import { ENTRY_TYPE_IDS } from "./entry-types";
import { sameText, toEntryText, type EntryText } from "./logic";

/**
 * Brouillons : le texte pas encore enregistré reste sur l'appareil, en clair, le temps que le
 * réseau revienne. Il est effacé dès qu'il est enregistré, et à la déconnexion
 * (`clearLocalData`). La clé porte le compte : une autre personne connectée sur le même
 * appareil ne voit ni n'envoie jamais ce brouillon.
 */
export type Draft = { id: string; date: LocalDate; text: EntryText };

const prefixOf = (userId: string) => `bloom:journal:${userId}:`;

function parse(id: string, raw: string | null): Draft | null {
  if (raw === null) return null;
  try {
    const { date, type, title, content, answers, keywords } = JSON.parse(raw) as Record<
      string,
      unknown
    >;
    const known = ENTRY_TYPE_IDS.find((entryType) => entryType === type);
    if (!known || typeof date !== "string" || typeof content !== "string") return null;
    const strings = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);
    return {
      id,
      date,
      text: toEntryText(known, {
        title: String(title ?? ""),
        content,
        answers: strings(answers),
        keywords: strings(keywords),
      }),
    };
  } catch {
    return null;
  }
}

/** Stockage plein ou interdit : l'enregistrement automatique continue sans brouillon. */
export function writeDraft(userId: string, { id, date, text }: Draft): void {
  try {
    localStorage.setItem(prefixOf(userId) + id, JSON.stringify({ date, ...text }));
  } catch {
    // Rien à faire de plus : l'écran dit déjà si la page est enregistrée.
  }
}

export function readDraft(userId: string, id: string): Draft | null {
  try {
    return parse(id, localStorage.getItem(prefixOf(userId) + id));
  } catch {
    return null;
  }
}

export function clearDraft(userId: string, id: string): void {
  try {
    localStorage.removeItem(prefixOf(userId) + id);
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}

/** Efface le brouillon une fois envoyé, sauf si la page a changé entre-temps. */
export function settleDraft(userId: string, sent: Draft): void {
  const kept = readDraft(userId, sent.id);
  if (kept && sameText(kept.text, sent.text)) clearDraft(userId, sent.id);
}

export function listDrafts(userId: string): Draft[] {
  try {
    const prefix = prefixOf(userId);
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(prefix))
      .flatMap((key) => parse(key.slice(prefix.length), localStorage.getItem(key)) ?? []);
  } catch {
    return [];
  }
}
