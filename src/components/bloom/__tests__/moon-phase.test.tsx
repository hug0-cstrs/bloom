import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MoonPhase } from "../moon-phase";

function litPath(illumination: number, waxing: boolean) {
  const { container } = render(<MoonPhase illumination={illumination} waxing={waxing} />);
  return container.querySelector("clipPath path")?.getAttribute("d");
}

describe("MoonPhase", () => {
  // Bord extérieur, puis limite de l'ombre : le dernier drapeau de chaque arc donne son côté.
  it.each([
    ["croissant à droite", 0.25, true, "M24 2A22 22 0 0 1 24 46A11.00 22 0 0 0 24 2Z"],
    ["gibbeuse à droite", 0.75, true, "M24 2A22 22 0 0 1 24 46A11.00 22 0 0 1 24 2Z"],
    ["croissant à gauche", 0.25, false, "M24 2A22 22 0 0 0 24 46A11.00 22 0 0 1 24 2Z"],
    ["gibbeuse à gauche", 0.75, false, "M24 2A22 22 0 0 0 24 46A11.00 22 0 0 0 24 2Z"],
    ["quartier : limite droite", 0.5, true, "M24 2A22 22 0 0 1 24 46A0.00 22 0 0 0 24 2Z"],
  ])("%s", (_name, illumination, waxing, expected) => {
    expect(litPath(illumination, waxing)).toBe(expected);
  });

  it("porte le nom de la phase, ou reste décorative", () => {
    const { container } = render(<MoonPhase illumination={1} waxing label="Pleine lune" />);
    expect(screen.getByRole("img", { name: "Pleine lune" })).toBeInTheDocument();
    expect(container.querySelector("[aria-hidden]")).toBeNull();
    render(<MoonPhase illumination={1} waxing />);
    expect(screen.getAllByRole("img")).toHaveLength(1);
  });
});
