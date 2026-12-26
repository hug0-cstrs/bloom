/** Marqueurs JPEG utiles ici. Chaque segment commence par 0xFF, puis l'un d'eux. */
const START = 0xd8;
const END = 0xd9;
const SCAN = 0xda;
const COMMENT = 0xfe;

/** Dimensions de l'image : SOF0 à SOF15, sauf DHT (C4), JPG (C8) et DAC (CC). */
const isFrame = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);

/** Position GPS, appareil, date, aperçus : tout part, sauf JFIF (E0) et le profil couleur (E2). */
const isMetadata = (marker: number) =>
  marker === COMMENT || (marker >= 0xe0 && marker <= 0xef && marker !== 0xe0 && marker !== 0xe2);

/** Dans les données compressées, 0xFF est suivi de 0 ou d'un repère de reprise (D0 à D7). */
const isData = (next: number) => next === 0 || (next >= 0xd0 && next <= 0xd7);

/**
 * Relit un JPEG segment par segment, sans se fier au type annoncé par le navigateur : rend ses
 * vraies dimensions et une copie sans métadonnées, coupée à la fin de l'image. `null` : ce n'est
 * pas un JPEG entier.
 */
export function cleanJpeg(
  bytes: Uint8Array,
): { bytes: Uint8Array<ArrayBuffer>; width: number; height: number } | null {
  if (bytes[0] !== 0xff || bytes[1] !== START) return null;
  const kept = [bytes.subarray(0, 2)];
  let size: { width: number; height: number } | null = null;
  let scanned = false;
  let at = 2;

  while (at + 1 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1]!;
    if (marker === 0xff) {
      at += 1; // Remplissage permis entre deux segments.
      continue;
    }
    if (marker === END) {
      if (!size || !scanned) return null;
      kept.push(bytes.subarray(at, at + 2));
      return { bytes: concat(kept), ...size };
    }

    const length = ((bytes[at + 2] ?? 0) << 8) | (bytes[at + 3] ?? 0);
    let end = at + 2 + length;
    if (length < 2 || end > bytes.length) return null;
    if (isFrame(marker)) {
      if (length < 8) return null;
      const height = (bytes[at + 5]! << 8) | bytes[at + 6]!;
      const width = (bytes[at + 7]! << 8) | bytes[at + 8]!;
      if (width === 0 || height === 0) return null;
      size = { width, height };
    }
    if (marker === SCAN) {
      scanned = true;
      while (end + 1 < bytes.length && (bytes[end] !== 0xff || isData(bytes[end + 1]!))) end += 1;
    }
    if (!isMetadata(marker)) kept.push(bytes.subarray(at, end));
    at = end;
  }
  return null;
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const whole = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}
