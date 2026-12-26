import { describe, expect, it } from "vitest";
import {
  energySummary,
  formatSleep,
  sleepSummary,
  sportSummary,
  waterSummary,
  type TrackedHabit,
} from "../logic";
import { periodHref, periodOf, readPeriod } from "../period";

// 2026-12-21 est un lundi.
const TODAY = "2026-12-21";

describe("périodes", () => {
  it("une semaine va du lundi au dimanche, sans futur dans les jours vécus", () => {
    const week = periodOf("semaine", "2026-12-17", TODAY);
    expect(week.days[0]).toBe("2026-12-14");
    expect(week.days.at(-1)).toBe("2026-12-20");
    expect(week.label).toBe("Semaine du 14 décembre");
    expect(week.past).toHaveLength(7);
    expect(week.previous).toBe("2026-12-10");
    expect(week.next).toBe(TODAY);
    expect(week.isCurrent).toBe(false);

    const current = periodOf("semaine", TODAY, TODAY);
    expect(current.past).toEqual([TODAY]);
    expect(current.next).toBeNull();
    expect(current.isCurrent).toBe(true);
  });

  it("un mois suit le calendrier et ne s'ouvre jamais sur l'avenir", () => {
    const month = periodOf("mois", TODAY, TODAY);
    expect(month.days).toHaveLength(31);
    expect(month.past).toHaveLength(21);
    expect(month.label).toBe("Décembre 2026");
    expect(month.previous).toBe("2026-11-21");
    expect(month.next).toBeNull();
    expect(periodOf("mois", "2026-11-30", TODAY).next).toBe("2026-12-21");
    expect(periodOf("mois", "2026-01-31", TODAY).next).toBe("2026-02-28");
  });

  it("un jour se nomme simplement", () => {
    expect(periodOf("jour", TODAY, TODAY).label).toBe("Aujourd'hui");
    expect(periodOf("jour", "2026-12-20", TODAY).label).toBe("Hier");
    expect(periodOf("jour", "2026-12-01", TODAY).label).toBe("Mardi 1er décembre");
  });

  it("lit l'adresse avec prudence", () => {
    expect(readPeriod({}, TODAY)).toMatchObject({ view: "semaine", anchor: TODAY });
    expect(readPeriod({ vue: "mois", jour: "2026-11-02" }, TODAY)).toMatchObject({
      view: "mois",
      anchor: "2026-11-02",
    });
    expect(readPeriod({ vue: "année", jour: "2027-01-01" }, TODAY).anchor).toBe(TODAY);
    expect(readPeriod({ jour: "2026-02-30" }, TODAY).anchor).toBe(TODAY);
    expect(readPeriod({ jour: ["2026-12-01"] }, TODAY).anchor).toBe(TODAY);
  });

  it("garde des adresses courtes", () => {
    expect(periodHref("semaine", TODAY, TODAY)).toBe("/suivi");
    expect(periodHref("jour", "2026-12-20", TODAY)).toBe("/suivi?vue=jour&jour=2026-12-20");
  });
});

describe("synthèses", () => {
  const week = periodOf("semaine", "2026-12-14", TODAY);
  const habit = (logs: Record<string, [number, number]>, extra: Partial<TrackedHabit> = {}) =>
    ({
      id: "h",
      name: "x",
      unit: null,
      target: 8,
      days: [],
      logs: Object.fromEntries(
        Object.entries(logs).map(([day, [value, target]]) => [day, { value, target }]),
      ),
      ...extra,
    }) satisfies TrackedHabit;

  it("formate une nuit", () => {
    expect(formatSleep(440)).toBe("7\u00a0h\u00a020");
    expect(formatSleep(480)).toBe("8\u00a0h");
    expect(formatSleep(365)).toBe("6\u00a0h\u00a005");
  });

  it("moyenne de sommeil sur les nuits notées seulement", () => {
    const summary = sleepSummary(week, {
      "2026-12-14": { sleep: 420, energy: null },
      "2026-12-16": { sleep: 450, energy: 4 },
    });
    expect(summary.values).toEqual([420, null, 450, null, null, null, null]);
    expect(summary).toMatchObject({ average: 435, nights: 2 });
    expect(sleepSummary(week, {}).average).toBeNull();
  });

  it("énergie moyenne au dixième", () => {
    const checkins = {
      "2026-12-14": { sleep: null, energy: 4 },
      "2026-12-15": { sleep: null, energy: 3 },
      "2026-12-16": { sleep: null, energy: 4 },
    };
    expect(energySummary(week, checkins)).toEqual({ average: 3.7, days: 3 });
  });

  it("eau : jours à l'objectif selon l'objectif de chaque jour", () => {
    const water = habit({ "2026-12-14": [8, 8], "2026-12-15": [8, 10], "2026-12-16": [5, 8] });
    expect(waterSummary(week, water)).toMatchObject({ atGoal: 1, days: 7, average: 3 });
  });

  it("le futur n'entre pas dans les séries de la semaine en cours", () => {
    const current = periodOf("semaine", TODAY, TODAY);
    expect(waterSummary(current, habit({ [TODAY]: [3, 8] })).values).toEqual([
      3,
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  it("sport : séances tenues et séances prévues", () => {
    const sport = habit(
      { "2026-12-14": [1, 1], "2026-12-16": [1, 1], "2026-12-17": [0, 1], "2026-12-20": [1, 1] },
      { days: [1, 3, 5], target: 1 },
    );
    expect(sportSummary(week, sport, [])).toEqual({ sessions: 3, planned: 3 });
    // Deux séances le même jour comptent deux fois ; celle d'un jour non coché compte aussi.
    const noted = ["2026-12-14", "2026-12-14", "2026-12-17"].map((date) => ({
      date,
      kind: "cardio" as const,
      minutes: null,
    }));
    expect(sportSummary(week, sport, noted)).toEqual({ sessions: 5, planned: 3 });
    expect(sportSummary(week, null, noted)).toEqual({ sessions: 3, planned: 0 });
  });
});
