import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flowerWeek } from "@/features/garden/logic";
import { pickMoments, type Moment } from "@/features/journal/moments";
import { weekDays } from "@/lib/dates";
import { KeepImage } from "../keep-image";
import {
  isQuiet,
  moodLine,
  readWeek,
  summarize,
  weekHref,
  type ReviewDay,
  type WeekSummary,
} from "../logic";
import { loadFont, transparent } from "../week-image";

const mocks = vi.hoisted(() => ({ drawWeek: vi.fn(), toastError: vi.fn() }));
vi.mock("../week-image", async (load) => ({
  ...(await load<typeof import("../week-image")>()),
  drawWeek: mocks.drawWeek,
}));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));

/** Un vendredi. */
const TODAY = "2026-12-25";
const WEEK = weekDays(TODAY);

describe("semaine affichée", () => {
  it("lit la semaine demandée, sinon celle en cours", () => {
    expect(readWeek("2026-12-16", TODAY).days[0]).toBe("2026-12-14");
    for (const asked of [undefined, "hier", "2026-02-31", "2027-01-10", ["2026-12-16"]]) {
      expect(readWeek(asked, TODAY).days).toEqual(WEEK);
    }
  });

  it("garde l'adresse nue pour la semaine en cours, sans mener au-delà", () => {
    expect(weekHref("2026-12-22", TODAY)).toBe("/bilan");
    expect(weekHref("2026-12-18", TODAY)).toBe("/bilan?semaine=2026-12-14");
    expect(readWeek(undefined, TODAY).next).toBeNull();
    expect(weekHref(readWeek("2026-12-14", TODAY).next!, TODAY)).toBe("/bilan");
  });
});

describe("moodLine", () => {
  it.each([
    [[null, null], null],
    [["pluie", null], "Pluie"],
    [["pluie", "soleil", "pluie"], "Le plus souvent : pluie"],
    [["pluie", "soleil"], "Un ciel changeant"],
    [["orage", "orage", "arc_en_ciel", "arc_en_ciel", "soleil"], "Un ciel changeant"],
  ] as const)("%o : %s", (moods, line) => {
    expect(moodLine([...moods])).toBe(line);
  });
});

describe("summarize", () => {
  const garden = (met: number) =>
    flowerWeek(
      WEEK.map((date, index) => ({
        date,
        planned: 4,
        met: index === 0 ? met : 0,
        bloomed: met === 4 && index === 0,
      })),
      TODAY,
    );
  const day = (date: string, rest: Partial<ReviewDay>): ReviewDay => ({
    date,
    mood: null,
    energy: null,
    sleep: null,
    ...rest,
  });
  const period = readWeek(undefined, TODAY);

  it("résume ce qui est noté", () => {
    const summary = summarize(period, garden(4), [
      day(WEEK[0]!, { mood: "soleil", energy: 4, sleep: 450 }),
      day(WEEK[1]!, { energy: 3, sleep: 420 }),
    ]);
    expect(summary).toMatchObject({
      monday: "2026-12-21",
      title: "4 habitudes tenues sur 20",
      mood: "Soleil",
    });
    expect(summary.days).toEqual(["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]);
    expect(summary.figures.map(({ name, value }) => [name, value])).toEqual([
      ["Énergie", "3,5 sur 5"],
      ["Sommeil", "7\u00a0h\u00a015"],
    ]);
    expect(isQuiet(garden(4), summary)).toBe(false);
  });

  it("laisse de côté ce qui n'est pas noté, sans rien reprocher", () => {
    const summary = summarize(period, garden(0), []);
    expect(summary).toMatchObject({ title: "Une semaine à ton rythme", mood: null, figures: [] });
    expect(isQuiet(garden(0), summary)).toBe(true);
    const noted = summarize(period, garden(0), [day(WEEK[0]!, { mood: "orage" })]);
    expect(isQuiet(garden(0), noted)).toBe(false);
  });
});

describe("pickMoments", () => {
  const page = (id: string, date: string, rest: Partial<Moment> = {}): Moment => ({
    id,
    date,
    type: "note",
    favorite: false,
    createdAt: `${date}T10:00:00Z`,
    excerpt: { title: "", answers: [], text: id },
    ...rest,
  });
  const ids = (pages: Moment[]) => pickMoments(pages).map(({ id }) => id);

  it("favorites, puis gratitudes, puis récentes, dans l'ordre de la semaine", () => {
    expect(
      ids([
        page("note-lundi", WEEK[0]!),
        page("favorite-mardi", WEEK[1]!, { favorite: true }),
        page("merci-mercredi", WEEK[2]!, { type: "gratitude" }),
        page("note-jeudi", WEEK[3]!),
        page("note-vendredi", WEEK[4]!),
      ]),
    ).toEqual(["favorite-mardi", "merci-mercredi", "note-vendredi"]);
  });

  it("une seule par jour, la plus choisie", () => {
    expect(
      ids([
        page("note", WEEK[0]!),
        page("favorite", WEEK[0]!, { favorite: true }),
        page("tard", WEEK[1]!, { createdAt: `${WEEK[1]}T20:00:00Z` }),
        page("tôt", WEEK[1]!),
      ]),
    ).toEqual(["favorite", "tard"]);
  });

  it("passe une page sans texte", () => {
    const blank = { excerpt: { title: "", answers: [], text: "" }, favorite: true };
    expect(ids([page("photo", WEEK[0]!, blank), page("mots", WEEK[0]!)])).toEqual(["mots"]);
    expect(ids([])).toEqual([]);
  });
});

it("transparent : accepte une couleur raccourcie par le build", () => {
  expect(transparent("#fff")).toBe("#ffffff00");
  expect(transparent("#1a2")).toBe("#11aa2200");
  expect(transparent("#1f2a44")).toBe("#1f2a4400");
});

it("loadFont : n'attend que la vraie police, et dessine même sans elle", async () => {
  const load = vi.fn().mockRejectedValue(new Error("NetworkError"));
  Object.defineProperty(document, "fonts", { configurable: true, value: { load } });
  await loadFont(500, '"fraunces", "fraunces Fallback"');
  expect(load).toHaveBeenCalledExactlyOnceWith('500 40px "fraunces"');
  Reflect.deleteProperty(document, "fonts");
});

describe("KeepImage", () => {
  const summary: WeekSummary = {
    monday: "2026-12-21",
    label: "Semaine du 21 décembre",
    title: "4 habitudes tenues sur 20",
    days: [],
    mood: null,
    figures: [],
  };
  const keep = async () => {
    render(
      <KeepImage summary={summary}>
        <p>Ma page</p>
      </KeepImage>,
    );
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Garder en image" })));
  };

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:image");
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.clearAllMocks());

  it("dessine la page affichée, la montre, puis propose de l'enregistrer", async () => {
    const file = new File(["x"], "bloom-semaine-2026-12-21.jpg", { type: "image/jpeg" });
    mocks.drawWeek.mockResolvedValue(file);
    await keep();
    const [given, page] = mocks.drawWeek.mock.calls[0]!;
    expect(given).toBe(summary);
    expect(page).toHaveTextContent(/^Ma page$/);
    expect(
      await screen.findByRole("img", {
        name: "Semaine du 21 décembre : 4 habitudes tenues sur 20",
      }),
    ).toHaveAttribute("src", "blob:image");
    expect(screen.getByText(/Jamais ton journal\.$/)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Enregistrer l'image" });
    expect(link).toHaveAttribute("download", file.name);
  });

  it("dit quand l'image n'a pas pu se faire, et laisse réessayer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.drawWeek.mockRejectedValue(new Error("No canvas"));
    await keep();
    expect(mocks.toastError).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Garder en image" })).toHaveAttribute(
      "aria-disabled",
      "false",
    );
  });
});
