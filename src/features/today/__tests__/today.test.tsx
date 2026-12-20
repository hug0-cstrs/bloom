import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Greeting } from "../header";
import { RefreshOnReturn } from "../refresh-on-return";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/features/profile/my-space", () => ({ MySpace: () => null }));
vi.mock("@/features/profile/queries", () => ({ getProfile: vi.fn() }));

describe("Greeting", () => {
  it.each([
    ["morning", "Bonjour Camille", "Bonjour"],
    ["afternoon", "Bel après-midi, Camille", "Bel après-midi"],
    ["evening", "Bonsoir Camille", "Bonsoir"],
    ["night", "Douce nuit, Camille", "Douce nuit"],
  ] as const)("%s : %s", (moment, withName, withoutName) => {
    const { container, rerender } = render(<Greeting moment={moment} name="Camille" />);
    expect(container.textContent?.trim()).toBe(withName);
    rerender(<Greeting moment={moment} name="" />);
    expect(container.textContent?.trim()).toBe(withoutName);
  });
});

describe("RefreshOnReturn", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function show(state: DocumentVisibilityState) {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
    document.dispatchEvent(new Event("visibilitychange"));
  }

  it("relit la page après une longue absence seulement", () => {
    vi.useFakeTimers();
    render(<RefreshOnReturn />);
    show("hidden");
    vi.advanceTimersByTime(60_000);
    show("visible");
    expect(refresh).not.toHaveBeenCalled();

    show("hidden");
    vi.advanceTimersByTime(6 * 60_000);
    show("visible");
    expect(refresh).toHaveBeenCalledOnce();
  });
});
