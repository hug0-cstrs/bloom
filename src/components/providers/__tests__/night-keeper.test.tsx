import { render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NightKeeper } from "../night-keeper";

const choice = { theme: "clair-de-lune", autoNight: true, timeZone: "Europe/Paris" } as const;
const shown = () => document.documentElement.dataset.theme;
const hidden = vi.spyOn(document, "hidden", "get");

function setHidden(value: boolean) {
  hidden.mockReturnValue(value);
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  hidden.mockReturnValue(false);
  document.documentElement.dataset.theme = "clair-de-lune";
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("change le thème d'un écran resté ouvert, à 21 h puis à 6 h", () => {
  vi.setSystemTime("2026-01-14T20:59:00+01:00");
  render(<NightKeeper {...choice} />);
  expect(shown()).toBe("clair-de-lune");
  vi.advanceTimersByTime(60_000);
  expect(shown()).toBe("nuit-etoilee");
  vi.advanceTimersByTime(9 * 3_600_000);
  expect(shown()).toBe("clair-de-lune");
});

it("relit l'heure quand l'app revient au premier plan", () => {
  vi.setSystemTime("2026-01-14T20:00:00+01:00");
  render(<NightKeeper {...choice} />);
  setHidden(true);
  // L'horloge de l'app était arrêtée : seule l'heure du système a avancé.
  vi.setSystemTime("2026-01-14T23:00:00+01:00");
  expect(shown()).toBe("clair-de-lune");
  setHidden(false);
  expect(shown()).toBe("nuit-etoilee");
});

it("suit un nouveau choix, et s'arrête avec l'écran", () => {
  vi.setSystemTime("2026-01-14T12:00:00+01:00");
  const { rerender, unmount } = render(<NightKeeper {...choice} />);
  rerender(<NightKeeper {...choice} theme="jardin-enchante" />);
  expect(shown()).toBe("jardin-enchante");
  unmount();
  vi.advanceTimersByTime(24 * 3_600_000);
  expect(shown()).toBe("jardin-enchante");
  expect(vi.getTimerCount()).toBe(0);
});
