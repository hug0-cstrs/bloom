import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { CheckCircle } from "../check-circle";
import { Counter } from "../counter";
import { ProgressRing } from "../progress-ring";
import { StarScale } from "../star-scale";

describe("CheckCircle", () => {
  function Task() {
    const [checked, setChecked] = useState(false);
    return (
      <label>
        <CheckCircle checked={checked} onCheckedChange={setChecked} />
        Boire une tisane
      </label>
    );
  }

  it("porte le nom de son libellé et change d'état au clic", () => {
    render(<Task />);
    const box = screen.getByRole("checkbox", { name: "Boire une tisane" });
    expect(box).toHaveAttribute("aria-checked", "false");
    fireEvent.click(box);
    expect(box).toHaveAttribute("aria-checked", "true");
    fireEvent.click(box);
    expect(box).toHaveAttribute("aria-checked", "false");
  });

  it("est atteignable au clavier", () => {
    render(<Task />);
    expect(screen.getByRole("checkbox")).toHaveAttribute("tabindex", "0");
  });
});

describe("ProgressRing", () => {
  it("annonce la progression en toutes lettres", () => {
    render(<ProgressRing value={4} max={6} label="Routine du matin" />);
    const ring = screen.getByRole("progressbar", { name: "Routine du matin" });
    expect(ring).toHaveAttribute("aria-valuenow", "4");
    expect(ring).toHaveAttribute("aria-valuetext", "4 sur 6");
  });

  it("reste dans ses bornes, même au-delà de l'objectif", () => {
    render(<ProgressRing value={10} max={8} label="Eau" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "8");
  });
});

describe("Counter", () => {
  const props = {
    label: "Hydratation",
    decreaseLabel: "Retirer un verre",
    increaseLabel: "Ajouter un verre",
    goal: 8,
  };

  it("ajoute et retire une unité", () => {
    const onValueChange = vi.fn();
    render(<Counter {...props} value={3} onValueChange={onValueChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter un verre" }));
    fireEvent.click(screen.getByRole("button", { name: "Retirer un verre" }));
    expect(onValueChange.mock.calls).toEqual([[4], [2]]);
    expect(screen.getByText("3 sur 8")).toBeInTheDocument();
  });

  it("ne descend pas sous le minimum", () => {
    const onValueChange = vi.fn();
    render(<Counter {...props} value={0} onValueChange={onValueChange} />);
    const button = screen.getByRole("button", { name: "Retirer un verre" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(button);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("StarScale", () => {
  it("expose cinq niveaux nommés et renvoie celui choisi", () => {
    const onValueChange = vi.fn();
    render(<StarScale label="Énergie" value={2} onValueChange={onValueChange} />);
    expect(screen.getByRole("radiogroup", { name: "Énergie" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(screen.getByRole("radio", { name: "2 sur 5" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("radio", { name: "4 sur 5" }));
    expect(onValueChange).toHaveBeenCalledWith(4);
  });

  it("accepte une échelle sans réponse", () => {
    render(<StarScale label="Énergie" value={null} onValueChange={() => {}} />);
    for (const star of screen.getAllByRole("radio")) {
      expect(star).toHaveAttribute("aria-checked", "false");
    }
  });
});
