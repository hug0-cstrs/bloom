import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { weekDays } from "@/lib/dates";
import { BloomGarden } from "../bloom-garden";
import { GardenCard } from "../garden-card";
import {
  bloomsThisWeek,
  flowerWeek,
  gardenWeek,
  todayLine,
  weekLabel,
  weekTitle,
  type GardenDay,
} from "../logic";

/** Un vendredi : quatre jours passés, deux à venir. */
const TODAY = "2026-12-25";
const WEEK = weekDays(TODAY);

type Judged = Partial<Omit<GardenDay, "date">>;
const week = (...days: Judged[]) =>
  gardenWeek(
    WEEK.map((date, index) => ({ date, planned: 4, met: 0, bloomed: false, ...days[index] })),
    TODAY,
  );

const FULL = { met: 4, bloomed: true };

describe("gardenWeek", () => {
  it("donne un état à chaque jour", () => {
    const { flowers } = week(FULL, { met: 2 }, { planned: 0 }, FULL, { met: 1 });
    expect(flowers.map((flower) => flower.state)).toEqual([
      "bloom",
      "bud",
      "rest",
      "bloom",
      "growing",
      "future",
      "future",
    ]);
    expect(flowers.filter((flower) => flower.isToday)).toHaveLength(1);
  });

  it("compte du lundi à aujourd'hui, sans les jours à venir", () => {
    const { blooms, met, planned } = week(FULL, { met: 2 }, { planned: 0 }, FULL, { met: 1 });
    expect({ blooms, met, planned }).toEqual({ blooms: 2, met: 11, planned: 16 });
  });

  it("garde éclose une fleur dont les habitudes ont changé depuis", () => {
    const { flowers, blooms } = week(
      { planned: 6, met: 3, bloomed: true },
      { planned: 0, bloomed: true },
    );
    expect(flowers.slice(0, 2).map((flower) => flower.state)).toEqual(["bloom", "bloom"]);
    expect(blooms).toBe(2);
  });

  it("relit une semaine passée : tout y compte, rien n'est en cours", () => {
    const days = weekDays("2026-12-15").map((date) => ({
      date,
      planned: 4,
      met: 2,
      bloomed: false,
    }));
    const { flowers, met, planned } = flowerWeek(days, TODAY);
    expect(flowers.every((flower) => flower.state === "bud" && !flower.isToday)).toBe(true);
    expect([met, planned]).toEqual([14, 28]);
  });

  it("refuse une semaine sans aujourd'hui", () => {
    expect(() => gardenWeek([], TODAY)).toThrow(RangeError);
  });
});

describe("textes", () => {
  it("accorde le résumé de la semaine", () => {
    expect(weekLabel(week())).toBe("7 bourgeons");
    expect(weekLabel(week(FULL))).toBe("1 jour éclos · 6 bourgeons");
    expect(weekLabel(week(FULL, FULL, FULL, FULL, FULL))).toBe("5 jours éclos · 2 bourgeons");
    expect(bloomsThisWeek(0)).toBe("Ta première fleur de la semaine se prépare");
    expect(bloomsThisWeek(1)).toBe("1 fleur éclose cette semaine");
    expect(bloomsThisWeek(5)).toBe("5 fleurs écloses cette semaine");
  });

  it("ne reproche jamais une semaine vide", () => {
    expect(weekTitle(week())).toBe("Cette semaine, tout peut encore fleurir");
    expect(weekTitle(week({ met: 1 }))).toBe("Cette semaine : 1 habitude tenue sur 20");
    expect(weekTitle(week(FULL))).toBe("Cette semaine : 4 habitudes tenues sur 20");
  });

  it.each([
    [{ planned: 4, met: 1 }, "Encore 3 habitudes et la fleur du jour s'ouvrira."],
    [{ planned: 4, met: 3 }, "Encore 1 habitude et la fleur du jour s'ouvrira."],
    [{ planned: 5, met: 3 }, "Encore 1 habitude et la fleur du jour s'ouvrira."],
    [{ planned: 10, met: 0 }, "Encore 8 habitudes et la fleur du jour s'ouvrira."],
    [{ planned: 1, met: 0 }, "Encore 1 habitude et la fleur du jour s'ouvrira."],
    [{ planned: 0 }, "Rien de prévu aujourd'hui : ton jardin se repose."],
    [{ planned: 5, met: 4, bloomed: true }, "La fleur du jour est éclose."],
  ])("dit ce qu'il reste aujourd'hui : %o", (today, line) => {
    expect(todayLine(week({}, {}, {}, {}, today))).toBe(line);
  });
});

describe("BloomGarden", () => {
  it("dit chaque fleur au lecteur d'écran", () => {
    render(<BloomGarden week={week(FULL, { met: 2 }, { planned: 0 }, {}, { met: 1 })} />);
    const list = screen.getByRole("list", { name: "Les fleurs de la semaine" });
    const labels = within(list)
      .getAllByRole("listitem")
      .map((item) => item.querySelector(".sr-only")?.textContent);
    expect(labels).toEqual([
      "lundi : fleur éclose",
      "mardi : en bouton, 2 sur 4",
      "mercredi : aucune habitude prévue",
      "jeudi : en bouton, 0 sur 4",
      "vendredi : aujourd'hui, en bouton, 1 sur 4",
      "samedi : à venir",
      "dimanche : à venir",
    ]);
    expect(screen.getByText("1 jour éclos · 6 bourgeons")).toBeInTheDocument();
  });

  it("dit aussi la fleur du jour quand elle est éclose", () => {
    render(<BloomGarden week={week({}, {}, {}, {}, FULL)} />);
    expect(screen.getByText("vendredi : aujourd'hui, fleur éclose")).toBeInTheDocument();
  });
});

it("GardenCard : toute la carte mène au jardin", () => {
  render(<GardenCard blooms={5} />);
  expect(screen.getByRole("link", { name: /^Mon jardin Bloom/ })).toHaveAttribute(
    "href",
    "/jardin",
  );
  expect(screen.getByText("5 fleurs écloses cette semaine")).toBeInTheDocument();
});
