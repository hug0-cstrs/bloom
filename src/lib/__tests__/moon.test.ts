import { describe, expect, it } from "vitest";
import { addLocalDays } from "../dates";
import { moonOn, nextMoon } from "../moon";

const PARIS = "Europe/Paris";

describe("moonOn", () => {
  // Dates publiées, dont deux éclipses de soleil, toujours à la nouvelle lune.
  it.each([
    ["2024-04-08", "new", "Bélier"],
    ["2026-08-12", "new", "Lion"],
    ["2025-03-14", "full", "Vierge"],
    ["2026-01-03", "full", "Cancer"],
    ["2026-12-24", "full", "Cancer"],
  ])("le %s : %s en %s", (date, phase, sign) => {
    const moon = moonOn(date, PARIS);
    expect(moon).toMatchObject({ phase, sign });
    expect(moon.illumination).toBeCloseTo(phase === "new" ? 0 : 1, 1);
  });

  it("place un quartier sur la journée du fuseau : 6 janvier 2025, 23 h 56 UTC", () => {
    expect(moonOn("2025-01-06", "UTC").phase).toBe("first-quarter");
    expect(moonOn("2025-01-06", PARIS).phase).toBe("waxing-crescent");
    expect(moonOn("2025-01-07", PARIS).phase).toBe("first-quarter");
  });

  it("suit l'ordre du cycle toute une année, un seul jour par phase principale", () => {
    const order = [
      "new",
      "waxing-crescent",
      "first-quarter",
      "waxing-gibbous",
      "full",
      "waning-gibbous",
      "last-quarter",
      "waning-crescent",
    ];
    let date = "2026-01-01";
    let previous = moonOn(date, PARIS);
    for (let day = 1; day < 365; day++) {
      date = addLocalDays(date, 1);
      const moon = moonOn(date, PARIS);
      const step = (order.indexOf(moon.phase) - order.indexOf(previous.phase) + 8) % 8;
      const principal = order.indexOf(previous.phase) % 2 === 0;
      expect(principal ? [1] : [0, 1], date).toContain(step);
      if (moon.phase.startsWith("waxing")) expect(moon.waxing, date).toBe(true);
      if (moon.phase.startsWith("waning")) expect(moon.waxing, date).toBe(false);
      previous = moon;
    }
  });

  it("refuse une date invalide", () => {
    expect(() => moonOn("2026-02-30", PARIS)).toThrow(RangeError);
  });
});

describe("nextMoon", () => {
  it("trouve la prochaine nouvelle et la prochaine pleine lune", () => {
    expect(nextMoon("new", "2026-08-01", PARIS)).toBe("2026-08-12");
    expect(nextMoon("full", "2026-08-01", PARIS)).toBe("2026-08-28");
  });

  it("compte la journée même, puis passe au cycle suivant", () => {
    expect(nextMoon("full", "2026-12-24", PARIS)).toBe("2026-12-24");
    expect(nextMoon("full", "2026-12-25", PARIS)).toBe("2027-01-22");
  });
});
