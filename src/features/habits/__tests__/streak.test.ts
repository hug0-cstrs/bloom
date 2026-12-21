import { describe, expect, it } from "vitest";
import { dayStatus, recentDays, streak, successRate, type HabitHistory } from "../logic";

// 2026-12-21 est un lundi.
const TODAY = "2026-12-21";

function habit(logs: Record<string, number | [number, number]>, extra: Partial<HabitHistory> = {}) {
  return {
    target: 2,
    days: [],
    since: "2026-01-01",
    logs: Object.fromEntries(
      Object.entries(logs).map(([date, log]) => [
        date,
        Array.isArray(log) ? { value: log[0], target: log[1] } : { value: log, target: 2 },
      ]),
    ),
    ...extra,
  } satisfies HabitHistory;
}

describe("dayStatus", () => {
  it("juge chaque jour avec son objectif, et aujourd'hui avec l'objectif actuel", () => {
    const h = habit({ "2026-12-20": [8, 8], [TODAY]: [8, 8] }, { target: 10 });
    expect(dayStatus(h, "2026-12-20", TODAY)).toBe("met");
    expect(dayStatus(h, TODAY, TODAY)).toBe("pending");
  });

  it("met hors jeu les jours non actifs, futurs ou d'avant le suivi", () => {
    const h = habit({}, { days: [1, 3, 5], since: "2026-12-10" });
    expect(dayStatus(h, "2026-12-20", TODAY)).toBe("off"); // dimanche
    expect(dayStatus(h, "2026-12-18", TODAY)).toBe("missed"); // vendredi
    expect(dayStatus(h, "2026-12-07", TODAY)).toBe("off");
    expect(dayStatus(h, "2026-12-23", TODAY)).toBe("off");
  });
});

describe("streak", () => {
  it("compte les jours tenus d'affilée, la journée en cours n'interrompt rien", () => {
    const h = habit({ "2026-12-18": 2, "2026-12-19": 3, "2026-12-20": 2 });
    expect(streak(h, TODAY)).toBe(3);
    expect(streak({ ...h, logs: { ...h.logs, [TODAY]: { value: 2, target: 2 } } }, TODAY)).toBe(4);
  });

  it("s'arrête au premier jour manqué, valeur insuffisante comprise", () => {
    expect(streak(habit({ "2026-12-18": 2, "2026-12-19": 1, "2026-12-20": 2 }), TODAY)).toBe(1);
    expect(streak(habit({ "2026-12-18": 2, "2026-12-20": 2 }), TODAY)).toBe(1);
  });

  it("saute les jours non actifs", () => {
    // Lundi, mercredi, vendredi : vendredi 18, mercredi 16, lundi 14 tenus.
    const h = habit({ "2026-12-14": 2, "2026-12-16": 2, "2026-12-18": 2 }, { days: [1, 3, 5] });
    expect(streak(h, TODAY)).toBe(3);
  });

  it("garde une série gagnée quand l'objectif augmente", () => {
    const h = habit({ "2026-12-19": [8, 8], "2026-12-20": [8, 8] }, { target: 10 });
    expect(streak(h, TODAY)).toBe(2);
  });

  it("ne remonte pas avant le suivi, et reste bornée", () => {
    const every = Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [`2026-12-${String(i + 1).padStart(2, "0")}`, 2]),
    );
    expect(streak(habit(every, { since: "2026-12-15" }), TODAY)).toBe(7);
    expect(streak(habit(every), TODAY, 5)).toBe(5);
    expect(streak(habit({}), TODAY)).toBe(0);
  });
});

describe("recentDays et successRate", () => {
  it("donne 7 jours du plus ancien à aujourd'hui, et un taux sans la journée en cours", () => {
    const h = habit(
      { "2026-12-15": 2, "2026-12-16": 2, "2026-12-18": 1, "2026-12-20": 2 },
      { days: [1, 2, 3, 4, 5, 7] },
    );
    const days = recentDays(h, TODAY);
    expect(days.map((d) => d.date)).toEqual([
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
      TODAY,
    ]);
    expect(days.map((d) => d.status)).toEqual([
      "met",
      "met",
      "missed",
      "missed",
      "off",
      "met",
      "pending",
    ]);
    expect(successRate(days)).toEqual({ met: 3, of: 5 });
  });
});
