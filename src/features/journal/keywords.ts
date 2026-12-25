/** Mêmes limites que la base. */
export const MAX_KEYWORDS = 5;
export const MAX_KEYWORD = 30;

/** « Été » et « ete » sont le même mot-clé, comme dans la base. */
export function foldKeyword(keyword: string): string {
  return keyword
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("œ", "oe")
    .replaceAll("æ", "ae");
}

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
    const same = (other: string) => foldKeyword(other) === foldKeyword(word);
    if (word && next.length < MAX_KEYWORDS && !next.some(same)) next.push(known.find(same) ?? word);
  }
  return next;
}

const SUGGESTIONS = 6;

/** Les mots-clés déjà utilisés qui contiennent ce qui est tapé, sans ceux de la page. */
export function suggestKeywords(current: string[], typed: string, known: string[]): string[] {
  const used = new Set(current.map(foldKeyword));
  const wanted = foldKeyword(clean(typed));
  return known
    .filter((keyword) => {
      const folded = foldKeyword(keyword);
      return !used.has(folded) && folded.includes(wanted);
    })
    .slice(0, SUGGESTIONS);
}
