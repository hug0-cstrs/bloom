import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Ambience } from "../ambience";

describe("Ambience", () => {
  it("reste un décor de deux boucles au plus", () => {
    const { container, rerender } = render(<Ambience />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelectorAll("[data-ambience]")).toHaveLength(2);
    rerender(<Ambience layers={1} />);
    expect(container.querySelectorAll("[data-ambience]")).toHaveLength(1);
  });
});
