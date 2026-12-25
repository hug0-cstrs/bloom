/**
 * Génère `public/illustrations/` depuis les aquarelles de `docs/design/stitch/illustrations/` :
 * recadrage, taille mobile (`-800`) et taille complète, en AVIF et WebP.
 * À relancer après l'ajout d'une image : node scripts/build-illustrations.mjs [nom…]
 * Sans nom, tout est refait. `<nom>-nuit` est la version Nuit étoilée de `<nom>`.
 */
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

// sharp est fourni par Next.js : pas de dépendance directe à ajouter.
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");

const SOURCE = "docs/design/stitch/illustrations";
const TARGET = "public/illustrations";
const SIZES = "src/lib/illustrations.json";
const MOBILE_WIDTH = 800;

/** Portion gardée [gauche, haut, droite, bas], de 0 à 1 : retire les bords de papier ou de photo. */
const CROPS = {
  amethyste: [0.235, 0, 0.765, 1],
  "connexion-ciel": [0.045, 0, 0.955, 0.92],
  "entete-clair-de-lune": [0.02, 0.02, 0.985, 1],
  "entete-jardin-enchante": [0.03, 0.05, 0.97, 1],
  "entete-nuit-etoilee": [0.045, 0.07, 0.95, 0.93],
  "grimoire-livre": [0.172, 0.09, 0.82, 0.88],
  "inspiration-tasse": [0.115, 0, 0.882, 1],
  "jardin-chaumiere": [0.045, 0.05, 0.95, 0.94],
  "jardin-fleurs": [0.095, 0, 0.885, 1],
  "jardin-semaine": [0.045, 0.01, 0.955, 0.955],
  lettre: [0.175, 0, 0.825, 0.9],
  "planning-nuages": [0.035, 0.06, 0.965, 0.95],
  "porte-jardin-crepuscule": [0.05, 0.02, 0.95, 0.95],
  "porte-onboarding": [0.045, 0.065, 0.96, 0.855],
  "rappels-bougie-cloche": [0.05, 0, 0.95, 0.92],
  "bougie-eteinte-nuit": [0.19, 0.13, 0.81, 0.75],
  "inspiration-coiffeuse-nuit": [0.188, 0.19, 0.808, 0.81],
  "inspiration-tasse-nuit": [0.125, 0.11, 0.885, 0.87],
  "jardin-fleurs-nuit": [0.103, 0.1, 0.903, 0.9],
  "rappels-bougie-cloche-nuit": [0.188, 0.182, 0.818, 0.812],
  "routine-matin-nuit": [0.14, 0.1, 0.86, 0.88],
  "routine-skincare-nuit": [0.193, 0.185, 0.813, 0.805],
  "routine-soir-nuit": [0.135, 0.135, 0.875, 0.875],
  "routine-sport-nuit": [0.093, 0.09, 0.913, 0.91],
  "routine-sunday-reset-nuit": [0.03, 0.02, 0.97, 0.96],
};

// L'avatar de démonstration n'est pas publié.
const all = (await readdir(SOURCE))
  .map((file) => file.replace(/\.webp$/, ""))
  .filter((name) => !name.startsWith("avatar-"));

const wanted = process.argv.slice(2);
const unknown = wanted.filter((name) => !all.includes(name));
if (unknown.length > 0) throw new Error(`Aquarelle inconnue : ${unknown.join(", ")}`);

const names = wanted.length > 0 ? wanted : all;
if (wanted.length === 0) await rm(TARGET, { recursive: true, force: true });
await mkdir(TARGET, { recursive: true });

async function build(name) {
  const image = sharp(`${SOURCE}/${name}.webp`);
  const { width, height } = await image.metadata();
  const [left, top, right, bottom] = CROPS[name] ?? [0, 0, 1, 1];
  const { data, info } = await image
    .extract({
      left: Math.round(left * width),
      top: Math.round(top * height),
      width: Math.round((right - left) * width),
      height: Math.round((bottom - top) * height),
    })
    .png()
    .toBuffer({ resolveWithObject: true });

  const outputs = [[name, info.width]];
  if (info.width > MOBILE_WIDTH) outputs.push([`${name}-${MOBILE_WIDTH}`, MOBILE_WIDTH]);
  for (const [file, w] of outputs) {
    await sharp(data).resize({ width: w }).avif({ quality: 55 }).toFile(`${TARGET}/${file}.avif`);
    await sharp(data).resize({ width: w }).webp({ quality: 78 }).toFile(`${TARGET}/${file}.webp`);
  }
  return [name, { width: info.width, height: info.height }];
}

// Par lots de 4 : l'encodage AVIF est lent, mais gourmand en mémoire.
const sizes = wanted.length > 0 ? JSON.parse(await readFile(SIZES, "utf8")) : {};
for (let i = 0; i < names.length; i += 4) {
  Object.assign(sizes, Object.fromEntries(await Promise.all(names.slice(i, i + 4).map(build))));
}

const sorted = Object.fromEntries(Object.entries(sizes).sort(([a], [b]) => (a < b ? -1 : 1)));
await writeFile(SIZES, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`${names.length} illustrations`);
