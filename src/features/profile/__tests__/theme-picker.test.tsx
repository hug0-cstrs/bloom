import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ThemeChoice } from "@/lib/theme-choice";
import { ThemePicker } from "../theme-picker";

const mocks = vi.hoisted(() => ({ update: vi.fn(), toast: vi.fn() }));
vi.mock("../actions", () => ({ updateTheme: mocks.update }));
vi.mock("sonner", () => ({ toast: { error: mocks.toast } }));

const day: ThemeChoice = { theme: "clair-de-lune", autoNight: false, timeZone: "Europe/Paris" };
const shown = () => document.documentElement.dataset.theme;
const night = () => screen.getByRole("switch", { name: /Nuit automatique/ });

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-01-14T22:00:00+01:00") });
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  mocks.update.mockResolvedValue({ ok: true });
  document.documentElement.dataset.theme = "clair-de-lune";
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("activée le soir, la nuit tombe aussitôt et dit quand le jour revient", async () => {
  const onChange = vi.fn();
  render(<ThemePicker current={day} onChange={onChange} />);
  fireEvent.click(night());
  expect(shown()).toBe("nuit-etoilee");
  expect(mocks.update).toHaveBeenCalledWith({ autoNight: true });
  expect(screen.getByRole("status")).toHaveTextContent("Clair de lune revient à 6 h.");
  await waitFor(() => expect(onChange).toHaveBeenCalledWith({ ...day, autoNight: true }));
});

it("en pleine nuit, choisir un thème prépare la journée sans changer l'écran", () => {
  document.documentElement.dataset.theme = "nuit-etoilee";
  render(<ThemePicker current={{ ...day, autoNight: true }} />);
  fireEvent.click(screen.getByRole("radio", { name: "Jardin enchanté" }));
  expect(shown()).toBe("nuit-etoilee");
  expect(screen.getByRole("radio", { name: "Jardin enchanté" })).toBeChecked();
  expect(mocks.update).toHaveBeenCalledWith({ theme: "jardin-enchante" });
  expect(screen.getByRole("status")).toHaveTextContent("Jardin enchanté revient à 6 h.");
});

it("en journée, change l'écran tout de suite et ne dit rien de plus", () => {
  vi.setSystemTime("2026-01-14T12:00:00+01:00");
  render(<ThemePicker current={{ ...day, autoNight: true }} />);
  fireEvent.click(screen.getByRole("radio", { name: "Jardin enchanté" }));
  expect(shown()).toBe("jardin-enchante");
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("remet tout en place si le choix n'est pas enregistré", async () => {
  mocks.update.mockResolvedValue({ ok: false, error: "Refusé" });
  render(<ThemePicker current={day} />);
  fireEvent.click(night());
  await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith("Refusé"));
  expect(shown()).toBe("clair-de-lune");
  expect(night()).not.toBeChecked();
});

it("décode les vignettes avec l'écran : en asynchrone, Chrome se figeait", () => {
  const { container } = render(<ThemePicker current={day} />);
  const previews = [...container.querySelectorAll("img")];
  expect(previews).toHaveLength(3);
  for (const preview of previews) expect(preview).toHaveAttribute("decoding", "sync");
});
