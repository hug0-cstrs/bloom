const NBSP = "\u00A0";
const NNBSP = "\u202F";
const SPACES = "[ \\u00A0\\u202F]";

const RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\.{3,}/g, "…"],
  // Apostrophe entre deux lettres : « l'eau », « aujourd'hui »
  [/(\p{L})'(?=\p{L})/gu, "$1’"],
  // Guillemets droits appariés, puis espaces à l'intérieur des guillemets
  [/"([^"\n]+)"/g, "«$1»"],
  [new RegExp(`«${SPACES}*`, "g"), `«${NBSP}`],
  [new RegExp(`${SPACES}*»`, "g"), `${NBSP}»`],
  // Ponctuation haute en fin de mot seulement : ni les URL ni les heures « 21:30 » ne changent
  [new RegExp(`([\\p{L}\\p{N}»)\\]…%€])${SPACES}*([;!?]+)(?=[\\s»)\\]]|$)`, "gu"), `$1${NNBSP}$2`],
  [new RegExp(`([\\p{L}\\p{N}»)\\]%€])${SPACES}*:(?=\\s|$)`, "gu"), `$1${NBSP}:`],
  // Nombre et unité restent sur la même ligne : « 21 h 30 », « 80 % »
  [/(\d) (?=(?:h|min)(?![\p{L}\p{N}])|[%€])/gu, `$1${NBSP}`],
  [/(\d\u00A0h) (?=\d)/g, `$1${NBSP}`],
];

/**
 * Applique la typographie française de `docs/CONTENT.md` § 2 à un texte de
 * l'interface. Peut être appliquée plusieurs fois sans changer le résultat.
 */
export function fr(text: string): string {
  return RULES.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    text,
  );
}
