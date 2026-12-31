import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CandleTimer } from "../candle-timer";

function candle(left: number, burning = true) {
  const { container } = render(<CandleTimer left={left} burning={burning} />);
  const svg = container.querySelector("svg")!;
  return {
    svg,
    melted: [...svg.querySelectorAll<SVGElement>("[style]")].map(({ style }) => style.transform),
    flame: svg.querySelector(".animate-flicker")!,
    smoke: svg.querySelector(".animate-smoke"),
  };
}

describe("CandleTimer", () => {
  // Le halo, la cire et la flamme descendent ensemble.
  it.each([
    ["neuve", 1, "0px"],
    ["à moitié", 0.5, "58px"],
    ["consumée", 0, "116px"],
    ["durée raccourcie entre-temps", 1.8, "0px"],
  ])("%s", (_name, left, expected) => {
    expect(candle(left).melted).toEqual(Array(3).fill(`translateY(${expected})`));
  });

  it("s'éteint dans un filet de fumée à la fin, pas avant", () => {
    expect(candle(0.01)).toMatchObject({ smoke: null, svg: { dataset: { lit: "true" } } });
    const out = candle(0, false);
    expect(out.smoke).not.toBeNull();
    expect(out.svg.dataset.lit).toBe("false");
  });

  it("fige la flamme en pause, et reste un décor", () => {
    expect(candle(0.5).flame).not.toHaveClass("[animation-play-state:paused]");
    const { flame, svg } = candle(0.5, false);
    expect(flame).toHaveClass("[animation-play-state:paused]");
    expect(svg).toHaveAttribute("aria-hidden", "true");
  });
});
