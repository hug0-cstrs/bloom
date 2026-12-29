/**
 * Génère `public/illustrations/` depuis les aquarelles de `docs/design/stitch/illustrations/` :
 * recadrage, taille mobile (`-800`), taille complète et vignette des planches du grimoire (`-200`),
 * en AVIF et WebP.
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

/** Planches du grimoire, une par fiche : elles ont aussi une vignette (`-200`). */
const PLATES = {
  amethyste: [0.235, 0, 0.765, 1],
  calendula: [0.009, 0.01, 0.991, 0.99],
  camomille: [0.098, 0.127, 0.876, 0.901],
  "chat-noir": [0.015, 0.015, 0.985, 0.985],
  citrine: [0.115, 0.126, 0.877, 0.884],
  cornaline: [0.04, 0.055, 0.962, 0.976],
  "cristal-de-roche": [0.152, 0.153, 0.837, 0.835],
  dragon: [0, 0, 1, 1],
  "equinoxe-automne": [0.02, 0, 0.956, 0.936],
  fees: [0.088, 0.087, 0.902, 0.9],
  imbolc: [0.07, 0.095, 0.93, 0.955],
  labradorite: [0.15, 0.147, 0.848, 0.842],
  "lapis-lazuli": [0.145, 0.139, 0.859, 0.85],
  lavande: [0.08, 0.077, 0.964, 0.957],
  licorne: [0.095, 0.096, 0.895, 0.896],
  lughnasadh: [0.184, 0.161, 0.836, 0.814],
  lutins: [0.058, 0.029, 0.935, 0.906],
  melisse: [0.011, 0.014, 0.991, 0.99],
  melusine: [0.085, 0.08, 0.908, 0.903],
  menthe: [0.094, 0.088, 0.912, 0.902],
  millepertuis: [0.018, 0.021, 0.946, 0.945],
  obsidienne: [0.162, 0.159, 0.837, 0.831],
  "oeil-de-tigre": [0.187, 0.189, 0.811, 0.811],
  ortie: [0.009, 0.01, 0.991, 0.99],
  "pierre-de-lune": [0.202, 0.217, 0.796, 0.809],
  "porte-bonheur": [0.122, 0.117, 0.871, 0.866],
  "quartz-rose": [0.115, 0.129, 0.856, 0.866],
  romarin: [0.069, 0.068, 0.932, 0.928],
  rose: [0.112, 0.139, 0.888, 0.911],
  sauge: [0.076, 0.054, 0.959, 0.933],
  selenite: [0.063, 0.069, 0.936, 0.939],
  "solstice-hiver": [0.128, 0.106, 0.868, 0.846],
  sorcieres: [0.105, 0.107, 0.879, 0.881],
  "signe-balance": [0.087, 0.032, 0.887, 0.832],
  "signe-belier": [0.164, 0.134, 0.826, 0.796],
  "signe-cancer": [0.18, 0.187, 0.813, 0.82],
  "signe-capricorne": [0.11, 0.13, 0.88, 0.9],
  "signe-gemeaux": [0.103, 0.082, 0.894, 0.873],
  "signe-lion": [0.1, 0.106, 0.903, 0.909],
  "signe-poissons": [0.11, 0.117, 0.887, 0.893],
  "signe-sagittaire": [0.107, 0.105, 0.897, 0.895],
  "signe-scorpion": [0.067, 0.071, 0.937, 0.941],
  "signe-taureau": [0.04, 0.058, 0.953, 0.972],
  "signe-verseau": [0.083, 0.074, 0.93, 0.921],
  "signe-vierge": [0.147, 0.144, 0.857, 0.854],
  "tarot-amoureux": [0.107, 0.103, 0.89, 0.887],
  "tarot-arcane-sans-nom": [0.13, 0.128, 0.865, 0.863],
  "tarot-bateleur": [0.141, 0.128, 0.851, 0.838],
  "tarot-chariot": [0.075, 0.067, 0.935, 0.927],
  "tarot-diable": [0.107, 0.101, 0.887, 0.881],
  "tarot-empereur": [0.067, 0.038, 0.947, 0.918],
  "tarot-etoile": [0.117, 0.074, 0.893, 0.851],
  "tarot-force": [0.06, 0.065, 0.91, 0.915],
  "tarot-hermite": [0.138, 0.129, 0.855, 0.846],
  "tarot-imperatrice": [0.09, 0.101, 0.92, 0.931],
  "tarot-jugement": [0.073, 0.08, 0.93, 0.937],
  "tarot-justice": [0.08, 0.079, 0.916, 0.916],
  "tarot-lune": [0.12, 0.119, 0.857, 0.856],
  "tarot-maison-dieu": [0.049, 0.055, 0.928, 0.933],
  "tarot-mat": [0.127, 0.142, 0.873, 0.888],
  "tarot-monde": [0.112, 0.132, 0.887, 0.907],
  "tarot-pape": [0.125, 0.122, 0.885, 0.881],
  "tarot-papesse": [0.115, 0.083, 0.875, 0.843],
  "tarot-pendu": [0.103, 0.072, 0.904, 0.873],
  "tarot-roue-de-fortune": [0.067, 0.065, 0.937, 0.935],
  "tarot-soleil": [0.144, 0.117, 0.844, 0.817],
  "tarot-temperance": [0.14, 0.163, 0.857, 0.879],
  thym: [0.009, 0.029, 0.972, 0.988],
  tilleul: [0.053, 0.043, 0.919, 0.905],
  turquoise: [0.139, 0.139, 0.86, 0.857],
};
const THUMB_WIDTH = 200;

/** Aquarelles de l'app reprises par une fiche du grimoire : elles ont aussi leur vignette. */
const THUMBS = [
  "grimoire-livre",
  "inspiration-tasse",
  "jardin-chaumiere",
  "jardin-fleurs",
  "jardin-nocturne",
  "lettre",
  "porte-jardin-crepuscule",
  "rappels-bougie-cloche",
  "routine-matin",
  "routine-skincare",
  "routine-soir",
  "routine-sunday-reset",
];
const hasThumb = (name) => name in PLATES || THUMBS.includes(name.replace(/-nuit$/, ""));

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
  const [left, top, right, bottom] = CROPS[name] ?? PLATES[name] ?? [0, 0, 1, 1];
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
  if (hasThumb(name)) outputs.push([`${name}-${THUMB_WIDTH}`, THUMB_WIDTH]);
  for (const [file, w] of outputs) {
    await sharp(data).resize({ width: w }).avif({ quality: 55 }).toFile(`${TARGET}/${file}.avif`);
    await sharp(data).resize({ width: w }).webp({ quality: 78 }).toFile(`${TARGET}/${file}.webp`);
  }
  const plate = name in PLATES && { plate: true };
  const thumb = hasThumb(name) && { thumb: true };
  return [name, { width: info.width, height: info.height, ...plate, ...thumb }];
}

// Par lots de 4 : l'encodage AVIF est lent, mais gourmand en mémoire.
const sizes = wanted.length > 0 ? JSON.parse(await readFile(SIZES, "utf8")) : {};
for (let i = 0; i < names.length; i += 4) {
  Object.assign(sizes, Object.fromEntries(await Promise.all(names.slice(i, i + 4).map(build))));
}

const sorted = Object.fromEntries(Object.entries(sizes).sort(([a], [b]) => (a < b ? -1 : 1)));
await writeFile(SIZES, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`${names.length} illustrations`);
