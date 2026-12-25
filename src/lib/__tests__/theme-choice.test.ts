import { describe, expect, it } from "vitest";
import {
  nextThemeChange,
  parseChoice,
  serializeChoice,
  themeAt,
  toThemeChoice,
  type ThemeChoice,
} from "../theme-choice";

const PARIS = "Europe/Paris";
const choice: ThemeChoice = { theme: "jardin-enchante", autoNight: true, timeZone: PARIS };

describe("themeAt", () => {
  it.each([
    ["05:59", "nuit-etoilee"],
    ["06:00", "jardin-enchante"],
    ["20:59", "jardin-enchante"],
    ["21:00", "nuit-etoilee"],
    ["00:00", "nuit-etoilee"],
  ])("à %s : %s", (time, expected) => {
    expect(themeAt(choice, new Date(`2026-01-14T${time}:00+01:00`))).toBe(expected);
  });

  it("suit le fuseau du profil, pas celui du serveur", () => {
    const now = new Date("2026-01-14T21:30:00+01:00");
    expect(themeAt({ ...choice, timeZone: "America/Montreal" }, now)).toBe("jardin-enchante");
    expect(themeAt({ ...choice, timeZone: "Asia/Tokyo" }, now)).toBe("nuit-etoilee");
  });

  it("garde le thème choisi quand la nuit automatique est désactivée", () => {
    const now = new Date("2026-01-14T23:00:00+01:00");
    expect(themeAt({ ...choice, autoNight: false }, now)).toBe("jardin-enchante");
  });
});

describe("nextThemeChange", () => {
  it.each([
    ["le matin", "2026-01-14T03:00:00+01:00", "2026-01-14T06:00:00+01:00"],
    ["à 6 h pile", "2026-01-14T06:00:00+01:00", "2026-01-14T21:00:00+01:00"],
    ["à 21 h pile", "2026-01-14T21:00:00+01:00", "2026-01-15T06:00:00+01:00"],
    ["le dernier soir du mois", "2026-01-31T23:00:00+01:00", "2026-02-01T06:00:00+01:00"],
    [
      "la nuit du passage à l'heure d'été",
      "2026-03-28T23:00:00+01:00",
      "2026-03-29T06:00:00+02:00",
    ],
    [
      "la nuit du passage à l'heure d'hiver",
      "2026-10-24T23:00:00+02:00",
      "2026-10-25T06:00:00+01:00",
    ],
  ])("%s", (_name, now, expected) => {
    expect(nextThemeChange(new Date(now), PARIS)).toEqual(new Date(expected));
  });
});

describe("copie sur l'appareil", () => {
  it("fait l'aller-retour, et ne garde le fuseau que s'il sert", () => {
    expect(serializeChoice(choice)).toBe("jardin-enchante|Europe/Paris");
    expect(parseChoice(serializeChoice(choice))).toEqual(choice);
    expect(serializeChoice({ ...choice, autoNight: false })).toBe("jardin-enchante");
  });

  it("lit les cookies d'avant la nuit automatique, et se méfie des autres", () => {
    const plain = { theme: "nuit-etoilee", autoNight: false, timeZone: PARIS };
    expect(parseChoice("nuit-etoilee")).toEqual(plain);
    expect(parseChoice("nuit-etoilee|Lune/Mer")).toEqual(plain);
    expect(parseChoice('"><script>|')).toEqual({ ...plain, theme: "clair-de-lune" });
    expect(parseChoice(undefined)).toEqual({ ...plain, theme: "clair-de-lune" });
  });

  it("lit le profil, même absent", () => {
    expect(toThemeChoice({ theme: "jardin-enchante", auto_night: true, timezone: PARIS })).toEqual(
      choice,
    );
    expect(toThemeChoice(null)).toEqual({
      theme: "clair-de-lune",
      autoNight: false,
      timeZone: PARIS,
    });
  });
});
