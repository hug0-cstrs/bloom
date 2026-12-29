import { readFileSync } from "node:fs";
import { SearchMoonPhase } from "astronomy-engine";
import { describe, expect, it } from "vitest";

/** La base ne sait pas calculer la lune : ses dates doivent rester celles de la page Lune. */
const sql = readFileSync("supabase/migrations/20261229100000_moon_reminders.sql", "utf8");

describe("dates de lune enregistrées dans la base", () => {
  it.each([
    ["new", 0],
    ["full", 180],
  ])("%s : aucune oubliée, à la seconde près, jusqu'à fin 2050", (phase, angle) => {
    const block = sql.split(`select '${phase}', unnest(array[`)[1]!.split("]")[0]!;
    const dates = [...block.matchAll(/'([^']+)Z'/g)].map(
      ([, text]) => new Date(`${text!.replace(" ", "T")}Z`),
    );
    expect(dates[0]!.getTime()).toBeLessThan(Date.parse("2026-12-31T00:00:00Z"));
    let from = new Date("2026-12-01T00:00:00Z");
    for (const date of dates) {
      const expected = SearchMoonPhase(angle, from, 40)!.date;
      expect(Math.abs(expected.getTime() - date.getTime())).toBeLessThan(2000);
      from = new Date(expected.getTime() + 86_400_000);
    }
    expect(from.getTime()).toBeGreaterThan(Date.parse("2050-12-01T00:00:00Z"));
    expect(SearchMoonPhase(angle, from, 40)!.date.getUTCFullYear()).toBe(2051);
  });
});
