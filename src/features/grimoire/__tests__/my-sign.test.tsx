import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MySign } from "../my-sign";

const { getBirthDate } = vi.hoisted(() => ({ getBirthDate: vi.fn() }));
vi.mock("@/features/profile/queries", () => ({
  getBirthDate,
  getProfile: () => Promise.resolve({ timeZone: "Europe/Paris" }),
}));
vi.mock("@/features/profile/actions", () => ({ updateBirthDate: vi.fn() }));

async function show(birthDate: string | null) {
  getBirthDate.mockResolvedValue(birthDate);
  await act(async () => {
    render(<MySign />);
  });
}

describe("mon signe", () => {
  it("propose de le trouver, sans date de naissance", async () => {
    await show(null);
    expect(screen.getByRole("button", { name: /Trouver mon signe/ })).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("mène à la fiche de son signe", async () => {
    await show("1995-08-10");
    expect(screen.getByRole("heading", { name: "Lion" })).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/grimoire/astrologie/lion");
  });

  it("montre les deux un jour de changement de signe", async () => {
    await show("2026-03-20");
    expect(screen.getByRole("heading", { name: "Entre deux signes" })).toBeInTheDocument();
    expect(screen.getAllByRole("link").map(({ textContent }) => textContent)).toEqual([
      "Poissons",
      "Bélier",
    ]);
  });
});
