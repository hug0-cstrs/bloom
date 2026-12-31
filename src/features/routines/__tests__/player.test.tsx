import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatCountdown, pauseTimer, remainingMs, resumeTimer, startTimer } from "../logic";
import type { RoutinePlay } from "../queries";
import { RoutinePlayer } from "../routine-player";

const mocks = vi.hoisted(() => ({
  progress: vi.fn(),
  back: vi.fn(),
  push: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("../actions", () => ({ setRoutineProgress: mocks.progress }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: mocks.back, push: mocks.push }) }));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));

const ROUTINE: RoutinePlay = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Rituel du soir",
  moment: "soir",
  steps: [
    {
      title: "Démaquillage",
      description: "Une huile tiède, puis l'eau claire.",
      durationMinutes: 3,
      opens: null,
    },
    { title: "Sérum", description: null, durationMinutes: null, opens: null },
    { title: "Gratitude", description: null, durationMinutes: null, opens: null },
  ],
  done: 0,
};
const DATE = "2026-12-21";

/** Allumée, éteinte, ou `undefined` sans bougie à l'écran. */
const candleLit = () => document.querySelector<SVGElement>("svg[data-lit]")?.dataset.lit;

describe("minuteur", () => {
  it("se calcule depuis l'heure de fin, même après une veille", () => {
    const timer = startTimer(3, 1_000);
    expect(remainingMs(timer, 1_000)).toBe(180_000);
    expect(remainingMs(timer, 61_000)).toBe(120_000);
    expect(remainingMs(timer, 999_000)).toBe(0);
    expect(remainingMs(timer, 0)).toBe(180_000);
  });

  it("se met en pause et reprend sans perdre de temps", () => {
    const paused = pauseTimer(startTimer(3, 0), 60_000);
    expect(remainingMs(paused, 500_000)).toBe(120_000);
    expect(remainingMs(resumeTimer(paused, 500_000), 530_000)).toBe(90_000);
  });

  it.each([
    [172_000, "02:52"],
    [59_001, "01:00"],
    [0, "00:00"],
    [3_900_000, "1:05:00"],
  ])("%i ms : %s", (ms, text) => {
    expect(formatCountdown(ms)).toBe(text);
  });
});

describe("RoutinePlayer", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date("2026-12-21T20:00:00Z"));
    mocks.progress.mockResolvedValue({ ok: true, data: undefined });
    localStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("joue les étapes, enregistre chaque pas et finit sur l'écran de fin", async () => {
    render(<RoutinePlayer routine={ROUTINE} date={DATE} />);
    expect(screen.getByRole("heading", { name: "Démaquillage" })).toBeInTheDocument();
    expect(screen.getByText("Étape 1 sur 3")).toBeInTheDocument();
    expect(screen.getByText("03:00 restant")).toBeInTheDocument();
    expect(candleLit()).toBe("true");

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Terminé" })));
    expect(await screen.findByRole("heading", { name: "Sérum" })).toHaveFocus();
    expect(screen.queryByText(/restant/)).toBeNull();
    expect(candleLit()).toBeUndefined();

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Passer" })));
    await screen.findByRole("heading", { name: "Gratitude" });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Terminé" })));
    expect(await screen.findByRole("heading", { name: "Routine accomplie" })).toHaveFocus();
    expect(screen.getByText("Belle nuit à toi.")).toBeInTheDocument();
    expect(mocks.progress.mock.calls.map(([input]) => input.stepsDone)).toEqual([1, 2, 3]);
    expect(mocks.progress).toHaveBeenLastCalledWith({
      routineId: ROUTINE.id,
      date: DATE,
      stepsDone: 3,
    });

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Recommencer" })));
    expect(await screen.findByRole("heading", { name: "Démaquillage" })).toBeInTheDocument();
    expect(mocks.progress).toHaveBeenLastCalledWith(expect.objectContaining({ stepsDone: 0 }));
  });

  it("reprend là où elle s'était arrêtée, minuteur compris", () => {
    render(<RoutinePlayer routine={ROUTINE} date={DATE} />);
    act(() => vi.advanceTimersByTime(52_000));
    expect(screen.getByText("02:08 restant")).toBeInTheDocument();

    // Fermée puis rouverte plus tard : le temps a continué de couler.
    const { unmount } = render(<RoutinePlayer routine={ROUTINE} date={DATE} />, {
      container: document.body.appendChild(document.createElement("div")),
    });
    unmount();
    vi.setSystemTime(new Date("2026-12-21T20:02:00Z"));
    render(<RoutinePlayer routine={{ ...ROUTINE, done: 0 }} date={DATE} />, {
      container: document.body.appendChild(document.createElement("div")),
    });
    expect(screen.getAllByText("01:00 restant").length).toBeGreaterThan(0);
  });

  // Page ouverte par son adresse : React reprend le HTML du serveur, qui ne connaît pas le minuteur.
  it("garde le minuteur au rechargement de la page", () => {
    const player = <RoutinePlayer routine={ROUTINE} date={DATE} />;
    render(player).unmount();
    vi.setSystemTime(new Date("2026-12-21T20:02:00Z"));
    const container = document.body.appendChild(document.createElement("div"));
    container.innerHTML = renderToString(player);
    render(player, { container, hydrate: true });
    expect(screen.getByText("01:00 restant")).toBeInTheDocument();
  });

  it("met le minuteur en pause, puis annonce la fin sans enchaîner", () => {
    render(<RoutinePlayer routine={ROUTINE} date={DATE} />);
    fireEvent.click(screen.getByRole("button", { name: "Mettre en pause" }));
    act(() => vi.advanceTimersByTime(600_000));
    expect(screen.getByText("03:00 restant")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Reprendre le minuteur" }));
    act(() => vi.advanceTimersByTime(181_000));
    expect(screen.getByText("Temps écoulé")).toBeInTheDocument();
    expect(candleLit()).toBe("false");
    expect(screen.getByText("Temps écoulé pour Démaquillage.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Démaquillage" })).toBeInTheDocument();
  });

  it("montre ce qu'une étape ouvre, et rien pour les autres", async () => {
    const steps = [{ ...ROUTINE.steps[1]!, title: "Mon bilan", opens: "review" as const }];
    const routine = { ...ROUTINE, steps: [...steps, ROUTINE.steps[2]!] };
    render(<RoutinePlayer routine={routine} date={DATE} guides={{ review: <p>Ma semaine</p> }} />);
    expect(screen.getByRole("heading", { name: "Mon bilan" })).toBeInTheDocument();
    expect(screen.getByText("Ma semaine")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Terminé" })));
    await screen.findByRole("heading", { name: "Gratitude" });
    expect(screen.queryByText("Ma semaine")).toBeNull();
  });

  it("reprend la progression enregistrée, et signale un envoi perdu", async () => {
    mocks.progress.mockRejectedValue(new Error("offline"));
    render(<RoutinePlayer routine={{ ...ROUTINE, done: 2 }} date={DATE} />);
    expect(screen.getByRole("heading", { name: "Gratitude" })).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Terminé" })));
    expect(mocks.toastError).toHaveBeenCalledOnce();
    expect(await screen.findByRole("heading", { name: "Routine accomplie" })).toBeInTheDocument();
  });
});
