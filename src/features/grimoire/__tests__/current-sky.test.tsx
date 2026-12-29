import { act, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SIGNS } from "@/lib/moon";
import { CurrentSky } from "../current-sky";
import { getChapter } from "../library";

vi.mock("@/features/profile/queries", () => ({
  getProfile: () => Promise.resolve({ timeZone: "Europe/Paris" }),
}));

async function show(now: string) {
  vi.setSystemTime(new Date(now));
  await act(async () => {
    render(<CurrentSky />);
  });
  return screen.getAllByRole("listitem");
}

describe("le ciel du moment", () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"] }));
  afterEach(() => void vi.useRealTimers());

  it("a une fiche pour chaque signe", () => {
    expect(getChapter("astrologie")!.pages.map(({ title }) => title)).toEqual([...SIGNS]);
  });

  it("mène de chaque astre à la fiche de son signe, et dit le suivant", async () => {
    const rows = await show("2026-12-30T08:00:00Z");
    expect(rows).toHaveLength(7);
    expect(within(rows[0]!).getByRole("link", { name: "Soleil en Capricorne" })).toHaveAttribute(
      "href",
      "/grimoire/astrologie/capricorne",
    );
    expect(rows[0]).toHaveTextContent("puis Verseau le 20 janvier");
    expect(rows[6]).toHaveTextContent("puis Taureau le 13 avril 2028");
  });

  it("explique une planète rétrograde sans alarmer, et se tait sinon", async () => {
    const rows = await show("2026-12-30T08:00:00Z");
    expect(rows[5]).toHaveTextContent("rétrograde");
    expect(screen.getByText(/Rétrograde : Jupiter jusqu’au 13 avril\./)).toBeInTheDocument();
    expect(screen.getByText(/elle n’annonce rien/)).toBeInTheDocument();
  });

  it("n'en parle pas quand aucune ne l'est", async () => {
    await show("2027-05-10T08:00:00Z");
    expect(screen.queryByText(/rétrograde/i)).toBeNull();
  });

  it("dit « demain » la veille d'un changement", async () => {
    const rows = await show("2027-01-19T08:00:00Z");
    expect(rows[0]).toHaveTextContent("Soleil en Capricornepuis Verseau demain");
  });
});
