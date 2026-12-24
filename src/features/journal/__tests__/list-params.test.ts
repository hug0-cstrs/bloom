import { describe, expect, it } from "vitest";
import { listHref, MAX_PAGES, monthTitle, readListView } from "../list-params";

const TODAY = "2026-12-24";
const ALL = { filter: "tout", day: null, month: "2026-12-01", pages: 1 };

describe("readListView", () => {
  it.each([
    ["rien", {}, ALL],
    ["un type", { type: "reve" }, { ...ALL, filter: "reve" }],
    ["les favoris", { favoris: "1" }, { ...ALL, filter: "favoris" }],
    ["un mois passé", { mois: "2026-02" }, { ...ALL, month: "2026-02-01" }],
    [
      "un jour, qui choisit son mois et retire le filtre",
      { jour: "2026-11-03", type: "reve", mois: "2026-02" },
      { ...ALL, day: "2026-11-03", month: "2026-11-01" },
    ],
  ])("lit %s", (_, params, view) => {
    expect(readListView(params, TODAY)).toEqual(view);
  });

  it.each([
    ["un type inconnu", { type: "tirage" }],
    ["un jour à venir", { jour: "2026-12-25" }],
    ["un jour impossible", { jour: "2026-02-30" }],
    ["un mois à venir", { mois: "2027-01" }],
    ["un mois trop ancien", { mois: "1999-12" }],
    ["un mois abîmé", { mois: ["2026-01", "x"] }],
    ["un nombre de pages abîmé", { pages: "beaucoup" }],
  ])("ignore %s", (_, params) => {
    expect(readListView(params, TODAY)).toEqual(ALL);
  });

  it("borne le nombre de pages", () => {
    expect(readListView({ pages: "9999" }, TODAY).pages).toBe(MAX_PAGES);
  });
});

describe("listHref", () => {
  it.each([
    [{}, "/journal"],
    [{ month: "2026-12-01" }, "/journal"],
    [{ filter: "favoris", pages: 2 }, "/journal?favoris=1&pages=2"],
    [{ filter: "reve", month: "2026-02-01" }, "/journal?type=reve&mois=2026-02"],
    [{ day: "2026-02-03", month: "2026-02-01" }, "/journal?jour=2026-02-03"],
  ] as const)("écrit %j", (view, href) => {
    expect(listHref(view, TODAY)).toBe(href);
    // Aller-retour : l'adresse redonne la même vue.
    const params = Object.fromEntries(new URL(href, "https://bloom.test").searchParams);
    expect(readListView(params, TODAY)).toMatchObject(view);
  });
});

it.each([
  ["2026-04-01", "Météo intérieure d'avril"],
  ["2026-08-01", "Météo intérieure d'août"],
  ["2026-10-01", "Météo intérieure d'octobre"],
  ["2025-03-01", "Météo intérieure de mars 2025"],
])("nomme le mois %s", (month, title) => {
  expect(monthTitle(month, TODAY)).toBe(title);
});
