import { describe, expect, it } from "vitest";
import { getPage } from "@/features/grimoire/library";
import { comingMoons, dayHref, monthHref, moonMonth, readMoonParams, RITUALS } from "../view";

const PARIS = "Europe/Paris";
const TODAY = "2026-12-29";

describe("readMoonParams", () => {
  it.each([
    [{}, "2026-12-01", null],
    [{ mois: "2027-02" }, "2027-02-01", null],
    [{ jour: "2027-01-22" }, "2027-01-01", "2027-01-22"],
    // Le jour l'emporte sur le mois.
    [{ jour: "2027-01-22", mois: "2025-03" }, "2027-01-01", "2027-01-22"],
    [{ jour: "2027-02-30" }, "2026-12-01", null],
    [{ jour: ["2027-01-22"] }, "2026-12-01", null],
    [{ mois: "1999-12" }, "2026-12-01", null],
    [{ mois: "2100-01" }, "2026-12-01", null],
    [{ mois: "<script>" }, "2026-12-01", null],
  ])("lit %j", (params, month, day) => {
    expect(readMoonParams(params, TODAY)).toEqual({ month, day });
  });

  it("relit les adresses qu'il écrit", () => {
    const read = (href: string) =>
      readMoonParams(Object.fromEntries(new URL(href, "https://bloom.test").searchParams), TODAY);
    expect(read(dayHref("2027-01-07"))).toEqual({ month: "2027-01-01", day: "2027-01-07" });
    expect(read(monthHref("2027-01-01", TODAY)!)).toEqual({ month: "2027-01-01", day: null });
    expect(monthHref("2026-12-01", TODAY)).toBe("/grimoire/lune");
  });
});

describe("moonMonth", () => {
  it("donne une lune à chaque jour, avec les phases publiées", () => {
    const { days, previous, next } = moonMonth("2026-12-01", TODAY, PARIS);
    expect(days).toHaveLength(31);
    expect(days.filter(({ phase }) => phase === "full").map(({ date }) => date)).toEqual([
      "2026-12-24",
    ]);
    expect(days.filter(({ phase }) => phase === "new").map(({ date }) => date)).toEqual([
      "2026-12-09",
    ]);
    expect([previous, next]).toEqual([
      "/grimoire/lune?mois=2026-11",
      "/grimoire/lune?mois=2027-01",
    ]);
  });

  it("s'arrête au bout du calendrier", () => {
    expect(moonMonth("2000-01-01", TODAY, PARIS).previous).toBeUndefined();
    expect(moonMonth("2099-12-01", TODAY, PARIS).next).toBeUndefined();
  });
});

describe("comingMoons", () => {
  it("met la plus proche d'abord", () => {
    expect(comingMoons(TODAY, PARIS)).toMatchObject([
      { phase: "new", date: "2027-01-07", when: "dans 9 jours" },
      { phase: "full", date: "2027-01-22", when: "dans 24 jours" },
    ]);
  });

  it("compte la lune du jour, puis celle du lendemain", () => {
    expect(comingMoons("2026-12-24", PARIS)[0]).toMatchObject({
      phase: "full",
      when: "aujourd'hui",
    });
    expect(comingMoons("2026-12-23", PARIS)[0]).toMatchObject({ phase: "full", when: "demain" });
  });
});

it("chaque lune a sa fiche dans le grimoire", () => {
  for (const slug of Object.values(RITUALS)) {
    expect(getPage("rituels", slug)?.correspondences.Durée).toBeTruthy();
  }
});
