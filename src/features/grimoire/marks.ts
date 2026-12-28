import type { ChapterSlug } from "./chapters";

export const MAX_NOTE = 2000;
const EXCERPT = 90;

/** Nom d'une fiche en base : « chapitre/fiche ». */
export const pageKey = ({ chapter, slug }: { chapter: ChapterSlug; slug: string }) =>
  `${chapter}/${slug}`;

/** Le début d'une note, sur une ligne, coupé entre deux mots. */
export function excerpt(note: string): string {
  const line = note.trim().replace(/\s+/g, " ");
  if (line.length <= EXCERPT) return line;
  const cut = line.slice(0, EXCERPT + 1);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > EXCERPT / 2 ? space : EXCERPT)}…`;
}

/**
 * Note pas encore enregistrée : gardée sur l'appareil, comme une page de journal, et effacée dès
 * qu'elle est enregistrée ou à la déconnexion. La clé porte le compte.
 */
const draftKey = (owner: string, page: string) => `bloom:grimoire:${owner}:${page}`;

export function readNoteDraft(owner: string, page: string): string | null {
  try {
    return localStorage.getItem(draftKey(owner, page));
  } catch {
    return null;
  }
}

export function writeNoteDraft(owner: string, page: string, content: string): void {
  try {
    localStorage.setItem(draftKey(owner, page), content);
  } catch {
    // Stockage plein ou interdit : l'enregistrement automatique continue sans brouillon.
  }
}

/** Efface le brouillon une fois envoyé, sauf si la note a changé entre-temps. */
export function settleNoteDraft(owner: string, page: string, sent: string): void {
  try {
    if (localStorage.getItem(draftKey(owner, page)) === sent) {
      localStorage.removeItem(draftKey(owner, page));
    }
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}
