import { fold } from "@/lib/fold";

/** Mêmes limites que la base. */
export const MAX_KEYWORDS = 5;
export const MAX_KEYWORD = 30;

const clean = (typed: string) =>
  typed
    .replaceAll("\0", "")
    .normalize("NFC")
    .replace(/^[\s#]+/, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Ajoute ce qui vient d'être tapé ; une virgule sépare deux mots-clés. Un mot-clé déjà utilisé
 * ailleurs garde son écriture, et n'est jamais mis deux fois sur la page.
 */
export function addKeywords(current: string[], typed: string, known: string[]): string[] {
  const next = [...current];
  for (const word of typed.split(",").map(clean)) {
    const same = (other: string) => fold(other) === fold(word);
    if (word && next.length < MAX_KEYWORDS && !next.some(same)) next.push(known.find(same) ?? word);
  }
  return next;
}

const SUGGESTIONS = 6;

/** Les mots-clés déjà utilisés qui contiennent ce qui est tapé, sans ceux de la page. */
export function suggestKeywords(current: string[], typed: string, known: string[]): string[] {
  const used = new Set(current.map(fold));
  const wanted = fold(clean(typed));
  return known
    .filter((keyword) => {
      const folded = fold(keyword);
      return !used.has(folded) && folded.includes(wanted);
    })
    .slice(0, SUGGESTIONS);
}
