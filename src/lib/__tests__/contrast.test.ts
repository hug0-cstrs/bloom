import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEMES } from "../themes";

const css = readFileSync("src/app/globals.css", "utf8");

function tokens(theme: string): Record<string, string> {
  const block = css.split(`:root[data-theme="${theme}"] {`)[1]?.split("\n}")[0] ?? "";
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
  );
}

function luminance(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const SURFACES = ["background", "card", "popover", "muted", "secondary", "sky", "lavender"];
const ACCENTS = ["primary", "accent", "mist", "gold", "orchid"];

const TEXT: [string, string][] = [
  ...SURFACES.flatMap((s): [string, string][] => [
    ["foreground", s],
    ["muted-foreground", s],
  ]),
  ...ACCENTS.map((a): [string, string] => [`${a}-foreground`, a]),
  ["destructive", "background"],
  ["destructive", "card"],
];

/** Contours de champs et de cases, anneau de focus. */
const CONTROLS: [string, string][] = [
  ["input", "background"],
  ["input", "card"],
  ["ring", "background"],
  ["ring", "card"],
  ["ring", "sky"],
  ["ring", "lavender"],
];

describe.each(THEMES.map((t) => t.id))("contrastes AA, %s", (theme) => {
  const t = tokens(theme);
  // Un token absent donne NaN : le test échoue au lieu de passer en silence.
  const ratio = (a: string, b: string) => contrast(t[a] ?? "", t[b] ?? "");

  it.each(TEXT)("texte %s sur %s ≥ 4,5", (text, surface) => {
    expect(ratio(text, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(CONTROLS)("contour %s sur %s ≥ 3", (control, surface) => {
    expect(ratio(control, surface)).toBeGreaterThanOrEqual(3);
  });
});

it("la couleur de la barre d'état suit le fond de chaque thème", () => {
  for (const { id, themeColor } of THEMES) expect(tokens(id).background).toBe(themeColor);
});
