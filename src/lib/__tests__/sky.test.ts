import { SearchSunLongitude } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import { addLocalDays, toLocalDate } from "../dates";
import { moonOn } from "../moon";
import { skyOn, sunSigns, type StarName } from "../sky";

const PARIS = "Europe/Paris";
const star = (name: StarName, date: string, timeZone = PARIS) =>
  skyOn(date, timeZone).find((position) => position.name === name)!;

describe("skyOn", () => {
  it("donne les sept astres visibles à l'œil nu", () => {
    expect(skyOn("2026-12-30", PARIS).map(({ name }) => name)).toEqual([
      "Soleil",
      "Lune",
      "Mercure",
      "Vénus",
      "Mars",
      "Jupiter",
      "Saturne",
    ]);
  });

  // Éphémérides publiées, en UTC : 30 juin 2026 à 5 h 52, 14 février 2026 à 0 h 11.
  it.each([
    ["Jupiter", "2026-06-29", "Cancer", "Lion", "2026-06-30"],
    ["Saturne", "2026-02-01", "Poissons", "Bélier", "2026-02-14"],
  ] as const)("%s, le %s : %s, puis %s le %s", (name, date, sign, next, on) => {
    expect(star(name, date)).toMatchObject({ sign, next: { sign: next, date: on } });
    expect(star(name, on).sign).toBe(next);
  });

  it("suit le fuseau : Mars entre en Vierge le 25 novembre 2026 à 23 h 37 UTC", () => {
    expect(star("Mars", "2026-11-20").next).toEqual({ sign: "Vierge", date: "2026-11-26" });
    expect(star("Mars", "2026-11-20", "America/New_York").next.date).toBe("2026-11-25");
  });

  // Stations publiées : Mars les 10 janvier et 1er avril 2027, Jupiter le 13 avril 2027.
  it("dit quand une planète est rétrograde, et jusqu'à quand", () => {
    expect(star("Mars", "2027-01-09").directOn).toBeUndefined();
    expect(star("Mars", "2027-01-11").directOn).toBe("2027-04-01");
    expect(star("Mars", "2027-04-02").directOn).toBeUndefined();
    expect(star("Jupiter", "2026-12-30").directOn).toBe("2027-04-13");
  });

  it("montre une planète qui revient dans le signe précédent", () => {
    // Vénus rétrograde, du 3 octobre au 14 novembre 2026.
    expect(star("Vénus", "2026-10-20")).toMatchObject({
      sign: "Scorpion",
      next: { sign: "Balance", date: "2026-10-25" },
      directOn: "2026-11-14",
    });
  });

  it("place le Soleil et la Lune comme le reste de l'app, toute une année", () => {
    let date = "2026-01-01";
    for (let day = 0; day < 365; day++) {
      const [sun, moon] = skyOn(date, PARIS);
      expect(moon!.sign, date).toBe(moonOn(date, PARIS).sign);
      expect(moon!.next.sign, date).not.toBe(moon!.sign);
      expect(sun!.directOn ?? moon!.directOn, date).toBeUndefined();
      expect(sun!.next.date >= date && moon!.next.date >= date, date).toBe(true);
      date = addLocalDays(date, 7);
      day += 6;
    }
    const { date: spring } = SearchSunLongitude(0, new Date("2027-01-01"), 100)!;
    expect(star("Soleil", "2027-03-01").next).toEqual({
      sign: "Bélier",
      date: toLocalDate(spring, PARIS),
    });
  });
});

describe("sunSigns", () => {
  // Équinoxe de mars 2026 : le 20 à 14 h 46 UTC, donc le 21 en Nouvelle-Zélande.
  it("donne un signe, ou deux le jour où le Soleil en change", () => {
    expect(sunSigns("2026-03-19", PARIS)).toEqual(["Poissons"]);
    expect(sunSigns("2026-03-20", PARIS)).toEqual(["Poissons", "Bélier"]);
    expect(sunSigns("2026-03-21", PARIS)).toEqual(["Bélier"]);
  });

  it("suit le fuseau", () => {
    expect(sunSigns("2026-03-21", "Pacific/Auckland")).toEqual(["Poissons", "Bélier"]);
  });

  it("remonte jusqu'en 1900", () => {
    expect(sunSigns("1900-01-01", PARIS)).toEqual(["Capricorne"]);
  });
});
