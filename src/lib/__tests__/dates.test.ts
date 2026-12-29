import { describe, expect, it } from "vitest";
import {
  addLocalDays,
  atLocalHour,
  formatLongFr,
  formatShortFr,
  isoDow,
  isActiveOn,
  localDaysBetween,
  monthOf,
  ofMonthFr,
  partOfDay,
  toLocalDate,
  todayLocal,
  weekDays,
  formatMonthFr,
  formatWeekdayFr,
  toLocalTime,
} from "../dates";
import { formatTimeFr } from "../format-time";

const PARIS = "Europe/Paris";

describe("toLocalDate", () => {
  it("change de jour à minuit dans le fuseau, pas à minuit UTC", () => {
    expect(toLocalDate("2026-01-14T22:59:59Z", PARIS)).toBe("2026-01-14");
    expect(toLocalDate("2026-01-14T23:00:00Z", PARIS)).toBe("2026-01-15");
  });

  it("suit l'heure d'été : minuit à Paris tombe à 22 h UTC", () => {
    expect(toLocalDate("2026-07-14T21:59:59Z", PARIS)).toBe("2026-07-14");
    expect(toLocalDate("2026-07-14T22:00:00Z", PARIS)).toBe("2026-07-15");
  });

  it("donne des journées différentes selon le fuseau", () => {
    const instant = "2026-03-10T12:00:00Z";
    expect(toLocalDate(instant, "Pacific/Auckland")).toBe("2026-03-11");
    expect(toLocalDate(instant, "Pacific/Pago_Pago")).toBe("2026-03-10");
  });

  it("refuse un instant ou un fuseau invalide", () => {
    expect(() => toLocalDate("pas une date", PARIS)).toThrow(RangeError);
    expect(() => toLocalDate("2026-01-14T12:00:00Z", "Lune/Mer")).toThrow(RangeError);
  });
});

describe("atLocalHour", () => {
  it("suit l'heure d'hiver et l'heure d'été", () => {
    expect(atLocalHour("2026-01-14", 21, PARIS).toISOString()).toBe("2026-01-14T20:00:00.000Z");
    expect(atLocalHour("2026-07-14", 21, PARIS).toISOString()).toBe("2026-07-14T19:00:00.000Z");
    expect(atLocalHour("2026-07-14", 0, PARIS).toISOString()).toBe("2026-07-13T22:00:00.000Z");
  });
});

describe("todayLocal", () => {
  it("utilise l'instant fourni", () => {
    expect(todayLocal(PARIS, new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
});

describe("addLocalDays", () => {
  it.each([
    ["passage à l'heure d'été", "2026-03-28", 2, "2026-03-30"],
    ["passage à l'heure d'hiver", "2026-10-24", 2, "2026-10-26"],
    ["année bissextile", "2028-02-28", 1, "2028-02-29"],
    ["changement d'année, en arrière", "2027-01-01", -1, "2026-12-31"],
  ])("%s", (_label, date, amount, expected) => {
    expect(addLocalDays(date, amount)).toBe(expected);
  });

  it.each(["2026-02-30", "2026-1-5", "14/04/2026", ""])("refuse « %s »", (date) => {
    expect(() => addLocalDays(date, 1)).toThrow(RangeError);
  });
});

describe("weekDays", () => {
  it("commence le lundi, même pour un dimanche et à cheval sur deux années", () => {
    const week = [
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ];
    expect(weekDays("2026-12-28")).toEqual(week);
    expect(weekDays("2027-01-03")).toEqual(week);
  });

  it("garde 7 jours distincts la semaine du changement d'heure", () => {
    expect(new Set(weekDays("2026-03-29")).size).toBe(7);
  });
});

describe("isoDow", () => {
  it("vaut 1 le lundi et 7 le dimanche", () => {
    expect(isoDow("2026-04-13")).toBe(1);
    expect(isoDow("2026-04-19")).toBe(7);
  });
});

describe("formats français", () => {
  it("écrit la date longue, avec « 1er » pour le premier du mois", () => {
    expect(formatLongFr("2026-04-14")).toBe("mardi 14 avril");
    expect(formatLongFr("2026-05-01")).toBe("vendredi 1er mai");
  });

  it("écrit la date courte", () => {
    expect(formatShortFr("2026-04-14")).toBe("14 avr.");
  });
});

it("formatTimeFr : heure en français, espaces insécables", () => {
  expect(formatTimeFr("10:30:00")).toBe("10\u00A0h\u00A030");
  expect(formatTimeFr("08:05")).toBe("8\u00A0h\u00A005");
  expect(formatTimeFr("18:00:00")).toBe("18\u00A0h");
});

it("isActiveOn : jours choisis, ou tous les jours", () => {
  const sunday = "2026-12-20";
  expect(isActiveOn([], sunday)).toBe(true);
  expect(isActiveOn([1, 7], sunday)).toBe(true);
  expect(isActiveOn([1, 3, 5], sunday)).toBe(false);
});

describe("partOfDay", () => {
  it.each([
    ["04:59", "night"],
    ["05:00", "morning"],
    ["11:59", "morning"],
    ["12:00", "afternoon"],
    ["17:59", "afternoon"],
    ["18:00", "evening"],
    ["22:59", "evening"],
    ["23:00", "night"],
  ])("à %s : %s", (time, expected) => {
    expect(partOfDay(`2026-01-14T${time}:00+01:00`, PARIS)).toBe(expected);
  });
});

it("formats du planning", () => {
  expect(formatWeekdayFr("2026-12-14")).toBe("lun.");
  expect(formatMonthFr("2026-08-31")).toBe("août 2026");
  expect(toLocalTime("2026-12-20T23:30:00Z", "Europe/Paris")).toBe("00:30:00");
});

describe("localDaysBetween", () => {
  it.each([
    ["2026-12-29", "2027-01-07", 9],
    ["2026-12-29", "2026-12-29", 0],
    ["2026-12-29", "2026-12-24", -5],
    // Le passage à l'heure d'été ne retire pas un jour.
    ["2026-03-28", "2026-03-30", 2],
  ])("du %s au %s : %i", (from, to, days) => {
    expect(localDaysBetween(from, to)).toBe(days);
  });
});

it("nomme un mois, avec son année si elle change", () => {
  expect(monthOf("2026-12-29")).toBe("2026-12-01");
  expect(ofMonthFr("2026-04-01", "2026-12-29")).toBe("d'avril");
  expect(ofMonthFr("2026-12-01", "2026-12-29")).toBe("de décembre");
  expect(ofMonthFr("2027-01-01", "2026-12-29")).toBe("de janvier 2027");
});
