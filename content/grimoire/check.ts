import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Ce qu'un texte ne peut pas évoquer sans ses précautions (`docs/CONTENT.md` § 6.3). */
const RISKY: [risk: string, words: RegExp][] = [
  ["feu", /\b(bougies?|encens|fumigations?)\b/i],
  ["huile", /\bhuiles? essentielles?\b/i],
  ["plante", /\b(infusions?|tisanes?|décoctions?)\b/i],
  ["bain", /\bbains?\b/i],
];

/** Une fiche inspire, elle ne soigne pas. La partie « science » peut, elle, employer ces mots. */
const PROMISES = /(?<!\p{L})(guéri\p{L}*|soign(?!eus)\p{L}*|prouv\p{L}*|thérapeutique\p{L}*)/iu;

/** Une carte ou un signe invite à réfléchir, il n'annonce rien. L'histoire du tarot peut, elle, en parler. */
const OMENS = /(?<!\p{L})(prédi\p{L}*|présage\p{L}*|malheur\p{L}*|danger\p{L}*|destin\p{L}*)/iu;

/** Ce qui ne va pas dans une fiche, d'après son texte. */
export function checkPage(chapter: string, source: string): string[] {
  const problems: string[] = [];
  const risks = /\brisks: \[([^\]]*)\]/.exec(source)?.[1];
  if (risks === undefined)
    problems.push("précautions absentes : écris `precautions: { risks: […] }`");
  const needs = (risk: string) => !risks?.includes(`"${risk}"`);

  if (chapter === "plantes") {
    if (needs("plante")) problems.push("précautions « plante » absentes");
    if (!/\bnotes: \[\s*"/.test(source)) problems.push("précautions propres à la plante absentes");
  }
  if (chapter === "pierres-cristaux" && needs("pierre")) {
    problems.push("précautions « pierre » absentes");
  }
  for (const [risk, words] of RISKY) {
    const found = words.exec(source)?.[0];
    if (found && needs(risk)) problems.push(`« ${found} » demande les précautions « ${risk} »`);
  }
  const tarot = chapter === "tarot";
  if (tarot && !/\bcard: \{/.test(source)) problems.push("mots-clés et question absents : `card`");
  const astrology = chapter === "astrologie";
  if (astrology && !source.includes("<Question text=")) problems.push("question absente");
  const facts = tarot ? "Histoire" : astrology ? "Ciel" : "Science";
  for (const block of ["Tradition", facts]) {
    if (!source.includes(`<${block}>`)) problems.push(`bloc <${block}> absent`);
  }
  const inspiring = source.replace(/<(Science|Histoire|Ciel)>[^]*?<\/\1>/g, "");
  const promise = PROMISES.exec(inspiring)?.[0];
  if (promise) problems.push(`« ${promise} » promet un effet`);
  const omen = (tarot || astrology) && OMENS.exec(inspiring)?.[0];
  if (omen) problems.push(`« ${omen} » sonne comme une prédiction`);
  return problems;
}

/** Lu par `next.config.ts` : une fiche incomplète arrête le build. */
export function checkGrimoire(folder = join(process.cwd(), "content/grimoire")): string[] {
  const index = readFileSync(join(folder, "index.ts"), "utf8");
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap(({ name: chapter }) =>
      readdirSync(join(folder, chapter)).flatMap((file) => {
        const problems = checkPage(chapter, readFileSync(join(folder, chapter, file), "utf8"));
        if (!index.includes(`"./${chapter}/${file}"`)) problems.push("absente de index.ts");
        return problems.map((problem) => `${chapter}/${file} : ${problem}`);
      }),
    );
}
