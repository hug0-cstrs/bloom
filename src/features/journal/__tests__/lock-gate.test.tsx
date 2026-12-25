import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JournalGate } from "../lock-gate";
import { LockKeeper } from "../lock-keeper";
import { markOpen } from "../lock-store";

const MINUTE = 60_000;
const fetchMock = vi.fn();
let visibility: DocumentVisibilityState = "visible";

function show(state: DocumentVisibilityState) {
  visibility = state;
  fireEvent(document, new Event("visibilitychange"));
}
const away = () => document.documentElement.hasAttribute("data-away");

beforeEach(() => {
  vi.useFakeTimers();
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  fetchMock.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  markOpen();
  render(
    <>
      <LockKeeper />
      <JournalGate closed={<p>Fermé</p>}>
        <p>Mon secret</p>
      </JournalGate>
    </>,
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("reverrouillage", () => {
  it("reste ouvert tant que l'app est affichée, et le dit au serveur chaque minute", () => {
    fetchMock.mockClear();
    act(() => vi.advanceTimersByTime(20 * MINUTE));
    expect(screen.getByText("Mon secret")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(20);
    expect(fetchMock).toHaveBeenCalledWith("/api/journal/verrou", {
      method: "POST",
      keepalive: true,
    });
  });

  it("voile la page en arrière-plan, et la rend après une courte absence", () => {
    show("hidden");
    expect(away()).toBe(true);
    fetchMock.mockClear();
    act(() => vi.advanceTimersByTime(5 * MINUTE - 1));
    expect(fetchMock).not.toHaveBeenCalled();
    show("visible");
    expect(away()).toBe(false);
    expect(screen.getByText("Mon secret")).toBeInTheDocument();
  });

  it("se referme après cinq minutes d'absence, sans attendre le serveur", () => {
    show("hidden");
    act(() => vi.advanceTimersByTime(5 * MINUTE));
    show("visible");
    expect(screen.queryByText("Mon secret")).toBeNull();
    expect(screen.getByText("Fermé")).toBeInTheDocument();
    fetchMock.mockClear();
    act(() => vi.advanceTimersByTime(3 * MINUTE));
    expect(fetchMock).not.toHaveBeenCalled();
    act(markOpen);
    expect(screen.getByText("Mon secret")).toBeInTheDocument();
  });

  it("cesse de demander quand rien n'est ouvert", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 409 }));
    await act(() => vi.advanceTimersByTimeAsync(MINUTE));
    fetchMock.mockClear();
    await act(() => vi.advanceTimersByTimeAsync(5 * MINUTE));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
