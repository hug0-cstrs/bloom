/**
 * Génère `public/illustrations/` depuis les aquarelles de `docs/design/stitch/illustrations/` :
 * recadrage, taille mobile (`-800`) et taille complète, en AVIF et WebP.
 * À relancer après l'ajout d'une image : node scripts/build-illustrations.mjs
 */
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

// sharp est fourni par Next.js : pas de dépendance directe à ajouter.
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");

const SOURCE = "docs/design/stitch/illustrations";
const TARGET = "public/illustrations";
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
};

// L'avatar de démonstration n'est pas publié.
const names = (await readdir(SOURCE))
  .map((file) => file.replace(/\.webp$/, ""))
  .filter((name) => !name.startsWith("avatar-"));

await rm(TARGET, { recursive: true, force: true });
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
const sizes = [];
for (let i = 0; i < names.length; i += 4) {
  sizes.push(...(await Promise.all(names.slice(i, i + 4).map(build))));
}

await writeFile(
  "src/lib/illustrations.json",
  `${JSON.stringify(Object.fromEntries(sizes), null, 2)}\n`,
);
console.log(`${names.length} illustrations`);
