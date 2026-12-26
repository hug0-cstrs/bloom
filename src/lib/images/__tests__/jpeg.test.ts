// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanJpeg } from "../jpeg";

const segment = (marker: number, body: number[]) => [
  0xff,
  marker,
  (body.length + 2) >> 8,
  (body.length + 2) & 0xff,
  ...body,
];
const text = (value: string) => [...new TextEncoder().encode(value)];
const START = [0xff, 0xd8];
const END = [0xff, 0xd9];
const JFIF = segment(0xe0, text("JFIF\0"));
const EXIF = segment(0xe1, text("Exif\0\0GPS 48.85"));
const PROFILE = segment(0xe2, text("ICC_PROFILE\0"));
/** 640 de large, 480 de haut. */
const FRAME = segment(0xc2, [8, 0x01, 0xe0, 0x02, 0x80, 1, 1, 0x11, 0]);
// Un 0xFF des données et un repère de reprise ne coupent pas l'image.
const SCAN = [...segment(0xda, [1, 1, 0, 0, 63, 0]), 1, 0xff, 0, 2, 0xff, 0xd0, 3];

const clean = (...parts: number[][]) => cleanJpeg(Uint8Array.from(parts.flat()));

describe("cleanJpeg", () => {
  it("rend les vraies dimensions et retire les métadonnées", () => {
    const comment = segment(0xfe, text("Chez moi"));
    expect(clean(START, JFIF, EXIF, PROFILE, comment, FRAME, SCAN, END)).toEqual({
      width: 640,
      height: 480,
      bytes: Uint8Array.from([START, JFIF, PROFILE, FRAME, SCAN, END].flat()),
    });
  });

  it("garde les passes d'une image progressive, pas une métadonnée glissée entre deux", () => {
    expect(clean(START, FRAME, SCAN, EXIF, SCAN, END)?.bytes).toEqual(
      Uint8Array.from([START, FRAME, SCAN, SCAN, END].flat()),
    );
  });

  it("coupe ce qui suit la fin de l'image", () => {
    expect(clean(START, FRAME, SCAN, END, text("<script>"))?.bytes).toEqual(
      Uint8Array.from([START, FRAME, SCAN, END].flat()),
    );
  });

  it("nettoie la photo d'un vrai appareil, position GPS comprise", () => {
    const photo = readFileSync("e2e/fixtures/photo-gps.jpg");
    expect(photo.includes("Exif")).toBe(true);
    const cleaned = cleanJpeg(photo);
    expect(cleaned).toMatchObject({ width: 1800, height: 2438 });
    expect(Buffer.from(cleaned!.bytes).includes("Exif")).toBe(false);
  });

  it.each([
    ["vide", []],
    ["un PNG", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
    ["une page web", text("<!doctype html><script>alert(1)</script>")],
    ["un début seul", START],
    ["une image coupée", [...START, ...FRAME, ...SCAN]],
    ["sans dimensions", [...START, ...SCAN, ...END]],
    ["sans contenu", [...START, ...FRAME, ...END]],
    ["un segment qui déborde", [...START, 0xff, 0xe1, 0xff, 0xff, 1, 2]],
    ["une longueur impossible", [...START, 0xff, 0xe1, 0, 0, ...FRAME, ...SCAN, ...END]],
    ["une taille nulle", [...START, ...segment(0xc0, [8, 0, 0, 0, 0, 1]), ...SCAN, ...END]],
  ])("refuse %s", (_, bytes) => {
    expect(clean(bytes)).toBeNull();
  });
});
