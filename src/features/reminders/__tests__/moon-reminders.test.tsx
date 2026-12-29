import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MoonReminders, type NextMoon } from "../moon-reminders";

const mocks = vi.hoisted(() => ({ save: vi.fn(), toastError: vi.fn() }));
vi.mock("../actions", () => ({ saveMoonReminders: mocks.save }));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));

const MOONS: NextMoon[] = [
  { phase: "new", name: "Nouvelle lune", label: "7 janvier" },
  { phase: "full", name: "Pleine lune", label: "22 janvier" },
];
const show = (phases: ("new" | "full")[] = []) =>
  render(<MoonReminders initial={{ phases, time: "20:00" }} moons={MOONS} />);
const toggle = (name: string) => screen.getByRole("switch", { name });
const tap = (name: string) => act(async () => fireEvent.click(toggle(name)));

beforeEach(() => {
  mocks.save.mockResolvedValue({ ok: true, data: undefined });
});
afterEach(() => vi.clearAllMocks());

describe("MoonReminders", () => {
  it("part éteint, puis s'allume à 20 h et montre l'heure", async () => {
    show();
    expect(toggle("Nouvelle lune")).not.toBeChecked();
    expect(toggle("Pleine lune")).toHaveAccessibleDescription("Prochaine : 22 janvier");
    expect(screen.queryByLabelText("Heure du murmure")).toBeNull();

    await tap("Pleine lune");
    expect(toggle("Pleine lune")).toBeChecked();
    expect(mocks.save).toHaveBeenLastCalledWith({ phases: ["full"], time: "20:00" });
    expect(screen.getByLabelText("Heure du murmure")).toHaveValue("20:00");

    await tap("Nouvelle lune");
    await tap("Pleine lune");
    expect(mocks.save).toHaveBeenLastCalledWith({ phases: ["new"], time: "20:00" });
  });

  it("enregistre l'heure, et ne garde pas un champ vidé", async () => {
    show(["new"]);
    const time = screen.getByLabelText("Heure du murmure");
    await act(async () => fireEvent.change(time, { target: { value: "21:30" } }));
    expect(mocks.save).toHaveBeenCalledExactlyOnceWith({ phases: ["new"], time: "21:30" });

    await act(async () => fireEvent.change(time, { target: { value: "" } }));
    expect(mocks.save).toHaveBeenCalledOnce();
    fireEvent.blur(time);
    expect(time).toHaveValue("21:30");
  });

  it("revient au dernier réglage enregistré quand l'envoi échoue", async () => {
    show(["new"]);
    mocks.save.mockRejectedValue(new Error("offline"));
    await tap("Pleine lune");
    expect(mocks.toastError).toHaveBeenCalledOnce();
    expect(toggle("Pleine lune")).not.toBeChecked();
    expect(toggle("Nouvelle lune")).toBeChecked();
  });
});
