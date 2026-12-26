import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ copiedAt: null as number | null }));
vi.mock("@/lib/offline-copy", () => ({
  get copiedAt() {
    return state.copiedAt;
  },
}));

import { copyTime, OfflineBanner } from "../offline-banner";

const reload = vi.fn();
const reach = vi.fn();
const setOnline = (value: boolean) =>
  act(async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);
    window.dispatchEvent(new Event(value ? "online" : "offline"));
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 27, 9, 0));
  state.copiedAt = null;
  vi.stubGlobal("fetch", reach.mockResolvedValue({ ok: true }));
  vi.stubGlobal("location", { ...window.location, reload });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  reload.mockReset();
  reach.mockReset();
});

it("date la copie, avec le jour quand ce n'est plus le même", () => {
  const now = new Date(2027, 0, 2, 9, 0);
  expect(copyTime(new Date(2027, 0, 2, 8, 12), now)).toBe("à 8\u00A0h\u00A012");
  expect(copyTime(new Date(2027, 0, 1, 18, 0), now)).toBe("le 1er janvier à 18\u00A0h");
});

it("ne dit rien en ligne, et prévient quand le réseau tombe", async () => {
  render(<OfflineBanner />);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  await setOnline(false);
  expect(screen.getByRole("status")).toHaveTextContent(/^Hors connexion$/);
  await setOnline(true);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  // La page est à jour : rien à recharger.
  expect(reload).not.toHaveBeenCalled();
});

it("remplace la copie au retour du réseau", async () => {
  state.copiedAt = new Date(2026, 11, 27, 8, 12).getTime();
  reach.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  render(
    <>
      <OfflineBanner />
      <div role="dialog" hidden />
    </>,
  );
  expect(screen.getByRole("status")).toHaveTextContent(/dernière mise à jour à 8/);
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  expect(reload).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  expect(reload).toHaveBeenCalledOnce();
});

it("ne recharge pas pendant une saisie, mais obéit au bouton", async () => {
  state.copiedAt = Date.now();
  render(
    <>
      <OfflineBanner />
      <input aria-label="Article" />
    </>,
  );
  screen.getByLabelText("Article").focus();
  await setOnline(true);
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(reload).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(reload).toHaveBeenCalledOnce();
});
