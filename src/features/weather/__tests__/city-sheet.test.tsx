import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CitySheet } from "../city-sheet";

const { findCities, updateCity } = vi.hoisted(() => ({ findCities: vi.fn(), updateCity: vi.fn() }));
vi.mock("../actions", () => ({ findCities, updateCity }));

const LYON = { name: "Lyon", latitude: 45.7, longitude: 4.8 };

async function openSheet(city: string | null = null) {
  render(<CitySheet city={city} />);
  fireEvent.click(screen.getByRole("button", { name: /Ma ville/ }));
  return screen.findByLabelText("Chercher une ville");
}

function search(field: HTMLElement, text: string) {
  fireEvent.change(field, { target: { value: text } });
  fireEvent.submit(field.closest("form")!);
}

describe("CitySheet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateCity.mockResolvedValue({ ok: true, data: undefined });
  });

  it("cherche, puis enregistre la ville choisie", async () => {
    findCities.mockResolvedValue({
      ok: true,
      data: [{ id: 1, region: "Auvergne-Rhône-Alpes, France", ...LYON }],
    });
    const field = await openSheet();
    expect(screen.queryByRole("button", { name: /Effacer/ })).toBeNull();
    search(field, "lyon");
    fireEvent.click(await screen.findByRole("button", { name: /Auvergne-Rhône-Alpes/ }));
    await waitFor(() => expect(updateCity).toHaveBeenCalledExactlyOnceWith({ city: LYON }));
  });

  it("n'envoie rien pour une recherche trop courte", async () => {
    search(await openSheet(), " l ");
    expect(await screen.findByText("Écris au moins 2 lettres.")).toBeInTheDocument();
    expect(findCities).not.toHaveBeenCalled();
  });

  it("annonce une recherche vide ou en échec", async () => {
    const field = await openSheet();
    findCities.mockResolvedValueOnce({ ok: true, data: [] });
    search(field, "zzzz");
    expect(await screen.findByText(/Aucune ville à ce nom/)).toBeInTheDocument();
    findCities.mockRejectedValueOnce(new Error("offline"));
    search(field, "lyon");
    expect(await screen.findByText(/Pas de connexion/)).toBeInTheDocument();
  });

  it("efface la ville", async () => {
    await openSheet("Lyon");
    fireEvent.click(screen.getByRole("button", { name: "Effacer Lyon" }));
    await waitFor(() => expect(updateCity).toHaveBeenCalledExactlyOnceWith({ city: null }));
  });
});
