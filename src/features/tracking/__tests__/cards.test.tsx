import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EnergyCard, SleepCard, WaterCard } from "../cards";

const mocks = vi.hoisted(() => ({
  setSleep: vi.fn(),
  setEnergy: vi.fn(),
  addToHabit: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock("@/features/checkins/actions", () => ({
  setSleep: mocks.setSleep,
  setEnergy: mocks.setEnergy,
}));
vi.mock("@/features/habits/add", () => ({ addToHabit: mocks.addToHabit }));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));

const DATE = "2026-12-21";
const CHART = { values: [420, null, 450], labels: ["L", "M", "M"], summary: "Résumé du graphique" };
const WATER = { id: "w1", name: "Hydratation", unit: "verres", target: 8 };

afterEach(() => vi.clearAllMocks());

describe("WaterCard", () => {
  it("ajoute un verre au jour noté, sans descendre sous zéro", async () => {
    mocks.addToHabit.mockResolvedValue(undefined);
    render(
      <WaterCard habit={WATER} date={DATE} value={0} chart={{ ...CHART, goal: 8 }} detail="" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Retirer un verre" }));
    expect(mocks.addToHabit).not.toHaveBeenCalled();

    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Ajouter un verre" })),
    );
    expect(mocks.addToHabit).toHaveBeenCalledWith(
      expect.objectContaining({ id: "w1", target: 8, value: 0, isWater: true }),
      DATE,
      1,
    );
  });

  it("une période passée se lit en graphique, avec son résumé", () => {
    render(
      <WaterCard
        habit={WATER}
        date={null}
        value={0}
        chart={{ ...CHART, goal: 8 }}
        detail="4 jours sur 7 à l'objectif"
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("Résumé du graphique")).toBeInTheDocument();
    expect(screen.getByText("4 jours sur 7 à l'objectif")).toBeInTheDocument();
  });
});

describe("EnergyCard", () => {
  it("note l'énergie du jour d'un tap", async () => {
    mocks.setEnergy.mockResolvedValue({ ok: true, data: undefined });
    render(<EnergyCard date={DATE} value={null} average={null} />);
    expect(screen.getByText("Comment va ton énergie ?")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("radio", { name: "4 sur 5" })));
    expect(mocks.setEnergy).toHaveBeenCalledWith({ date: DATE, energy: 4 });
  });

  it("montre la moyenne d'une période, au format français", () => {
    render(<EnergyCard date={null} value={null} average={3.3} />);
    expect(screen.getByText("3,3 sur 5 en moyenne")).toBeInTheDocument();
    expect(screen.getByText("Équilibre tranquille")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
  });
});

describe("SleepCard", () => {
  it("note une nuit en heures et minutes, et refuse une saisie impossible", async () => {
    mocks.setSleep.mockResolvedValue({ ok: true, data: undefined });
    render(<SleepCard date={DATE} minutes={null} average={null} chart={CHART} />);
    fireEvent.click(screen.getByRole("button", { name: "Noter ma nuit" }));

    fireEvent.change(await screen.findByLabelText("Heures"), { target: { value: "7" } });
    fireEvent.change(screen.getByLabelText("Minutes"), { target: { value: "75" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Indique des heures");
    expect(mocks.setSleep).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Minutes"), { target: { value: "20" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Enregistrer" })));
    expect(mocks.setSleep).toHaveBeenCalledWith({ date: DATE, minutes: 440 });
  });

  it("efface une nuit notée", async () => {
    mocks.setSleep.mockResolvedValue({ ok: true, data: undefined });
    render(<SleepCard date={DATE} minutes={440} average={null} chart={CHART} />);
    expect(screen.getByText("7 h 20")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Modifier" }));
    await act(async () =>
      fireEvent.click(await screen.findByRole("button", { name: "Effacer cette nuit" })),
    );
    expect(mocks.setSleep).toHaveBeenCalledWith({ date: DATE, minutes: null });
  });

  it("une période montre la moyenne et son graphique", () => {
    render(<SleepCard date={null} minutes={null} average={455} chart={CHART} />);
    expect(screen.getByText("7 h 35")).toBeInTheDocument();
    expect(screen.getByText("Moyenne douce")).toBeInTheDocument();
    expect(screen.getByText("Résumé du graphique")).toBeInTheDocument();
  });
});
