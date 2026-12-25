import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EntryPreview } from "../entry-card";
import { JournalSearch } from "../journal-search";
import { MoodCalendar } from "../mood-calendar";

const mocks = vi.hoisted(() => ({ searchEntries: vi.fn(), keywordEntries: vi.fn() }));
vi.mock("../actions", () => mocks);

const entry = (title: string): EntryPreview => ({
  id: title,
  type: "reve",
  favorite: false,
  dateLabel: "Hier",
  moon: { illumination: 1, waxing: true },
  excerpt: { title, answers: [], text: "" },
  photos: [],
  keywords: ["Forêt"],
  mood: null,
});
const found = (...titles: string[]) => ({
  ok: true,
  data: { entries: titles.map(entry), more: false },
});

const field = () => screen.getByRole("searchbox", { name: "Rechercher dans mon journal" });
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const wait = () => act(() => vi.advanceTimersByTimeAsync(300));

describe("JournalSearch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.searchEntries.mockReset();
    mocks.keywordEntries.mockReset();
    render(<JournalSearch>Toute la liste</JournalSearch>);
  });
  afterEach(() => vi.useRealTimers());

  it("remplace la liste par les pages trouvées, puis la rend", async () => {
    mocks.searchEntries.mockResolvedValue(found("Le lac"));
    type("la");
    type("  lac ");
    await wait();
    expect(mocks.searchEntries).toHaveBeenCalledExactlyOnceWith({ query: "lac" });
    expect(screen.getByRole("heading", { name: "Le lac" })).toBeDefined();
    expect(screen.getByRole("status").textContent).toBe("1 page trouvée");
    expect(screen.queryByText("Toute la liste")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Effacer la recherche" }));
    expect(screen.getByText("Toute la liste")).toBeDefined();
    expect(document.activeElement).toBe(field());
  });

  it("ignore une réponse arrivée après celle des derniers mots", async () => {
    let answerLate: (value: unknown) => void = () => undefined;
    mocks.searchEntries.mockReturnValueOnce(new Promise((resolve) => (answerLate = resolve)));
    mocks.searchEntries.mockResolvedValueOnce(found("Forêt"));
    type("for");
    await wait();
    type("foret");
    await wait();
    await act(async () => answerLate(found("Formulaire")));
    expect(screen.getByRole("heading", { name: "Forêt" })).toBeDefined();
    expect(screen.queryByRole("heading", { name: "Formulaire" })).toBeNull();
  });

  it("montre les pages d'un mot-clé, puis la liste", async () => {
    mocks.searchEntries.mockResolvedValue(found("Le lac"));
    type("lac");
    await wait();
    mocks.keywordEntries.mockResolvedValue(found("Le lac", "Le bois"));
    fireEvent.click(screen.getByRole("button", { name: "Forêt" }));
    const heading = screen.getByRole("heading", { name: "Mot-clé : Forêt" });
    expect(document.activeElement).toBe(heading);
    expect(field()).toHaveProperty("value", "");
    await wait();
    expect(mocks.keywordEntries).toHaveBeenCalledExactlyOnceWith({ keyword: "Forêt" });
    expect(mocks.searchEntries).toHaveBeenCalledOnce();
    expect(screen.getByRole("status").textContent).toBe("2 pages trouvées");

    fireEvent.click(screen.getByRole("button", { name: "Toutes les pages" }));
    expect(screen.queryByRole("heading", { name: "Mot-clé : Forêt" })).toBeNull();
    expect(screen.getByText("Toute la liste")).toBeDefined();
  });

  it("quitte le mot-clé dès qu'on cherche un mot", async () => {
    mocks.searchEntries.mockResolvedValue(found("Le lac"));
    type("lac");
    await wait();
    mocks.keywordEntries.mockResolvedValue(found("Le bois"));
    fireEvent.click(screen.getByRole("button", { name: "Forêt" }));
    await wait();
    type("lac");
    expect(screen.queryByRole("heading", { name: "Mot-clé : Forêt" })).toBeNull();
    await wait();
    expect(screen.getByRole("heading", { name: "Le lac" })).toBeDefined();
  });

  it("ne cherche pas des espaces", async () => {
    type("   ");
    await wait();
    expect(mocks.searchEntries).not.toHaveBeenCalled();
    expect(screen.getByText("Toute la liste")).toBeDefined();
  });

  it("dit quand rien ne correspond, ou quand la recherche échoue", async () => {
    mocks.searchEntries.mockResolvedValueOnce(found());
    type("xyz");
    await wait();
    expect(screen.getByRole("heading", { name: "Rien avec ces mots" })).toBeDefined();
    mocks.searchEntries.mockRejectedValueOnce(new Error("offline"));
    type("xyzz");
    await wait();
    expect(screen.getByRole("alert").textContent).toContain("n'a pas abouti");
  });
});

it("MoodCalendar : les jours passés s'ouvrent, l'avenir non", () => {
  const day = (date: string) => ({ date, mood: null, written: false });
  render(
    <MoodCalendar
      today="2026-12-03"
      view={{ filter: "tout", day: "2026-12-02", month: "2026-12-01", pages: 1 }}
      days={[
        { date: "2026-12-01", mood: "soleil", written: true },
        day("2026-12-02"),
        day("2026-12-03"),
        day("2026-12-04"),
      ]}
    />,
  );
  const link = (name: string) => screen.getByRole("link", { name });
  expect(link("mardi 1 décembre, Soleil, avec une page").getAttribute("href")).toBe(
    "/journal?jour=2026-12-01",
  );
  expect(link("mercredi 2 décembre").getAttribute("aria-current")).toBe("true");
  expect(link("mercredi 2 décembre").getAttribute("href")).toBe("/journal");
  expect(link("jeudi 3 décembre").getAttribute("aria-current")).toBe("date");
  expect(screen.queryByRole("link", { name: /4 décembre/ })).toBeNull();
  expect(screen.queryByRole("link", { name: "Mois suivant" })).toBeNull();
  expect(link("Mois précédent").getAttribute("href")).toBe("/journal?mois=2026-11");
  expect(screen.getByText("1/4 jours notés")).toBeDefined();
});
