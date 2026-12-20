/**
 * Génère `public/icons/` depuis `scripts/app-icon.svg` : icônes de l'app et écrans de
 * lancement iOS, un par taille d'iPhone (`src/lib/launch-screens.json`).
 * À relancer après un changement de l'icône ou de la liste : node scripts/build-app-icons.mjs
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

// sharp est fourni par Next.js : pas de dépendance directe à ajouter.
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");

const TARGET = "public/icons";
/** Fond du thème Clair de lune, comme `background_color` du manifeste. */
const BACKGROUND = "#f8f5ee";

const icon = await readFile("scripts/app-icon.svg");
const screens = JSON.parse(await readFile("src/lib/launch-screens.json", "utf8"));
await mkdir(TARGET, { recursive: true });

const render = (size) => sharp(icon, { density: 300 }).resize(size, size);

// iOS et Android découpent eux-mêmes les coins : l'image reste carrée et opaque.
for (const size of [180, 192, 512]) {
  await render(size).removeAlpha().png().toFile(`${TARGET}/icon-${size}.png`);
}

// Un .ico n'est qu'un en-tête de 22 octets devant un PNG.
const favicon = await render(48).png().toBuffer();
const header = Buffer.from([0, 0, 1, 0, 1, 0, 48, 48, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 22, 0, 0, 0]);
header.writeUInt32LE(favicon.length, 14);
await writeFile("src/app/favicon.ico", Buffer.concat([header, favicon]));

for (const { width, height, ratio } of screens) {
  const size = Math.round(112 * ratio);
  const corners = Buffer.from(
    `<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * 0.24}"/></svg>`,
  );
  const mark = await render(size)
    .composite([{ input: corners, blend: "dest-in" }])
    .png()
    .toBuffer();
  await sharp({
    create: {
      width: width * ratio,
      height: height * ratio,
      channels: 3,
      background: BACKGROUND,
    },
  })
    .composite([{ input: mark, gravity: "centre" }])
    .png({ palette: true })
    .toFile(`${TARGET}/launch-${width * ratio}x${height * ratio}.png`);
}

console.log(`${screens.length} écrans de lancement et 3 icônes dans ${TARGET}`);
