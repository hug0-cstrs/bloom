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
  for (const block of ["Tradition", "Science"]) {
    if (!source.includes(`<${block}>`)) problems.push(`bloc <${block}> absent`);
  }
  const promise = PROMISES.exec(source.replace(/<Science>[^]*?<\/Science>/g, ""))?.[0];
  if (promise) problems.push(`« ${promise} » promet un effet`);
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
