import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UniverseSummary } from "../queries";
import { UniverseList } from "../universe-list";

const actions = vi.hoisted(() => ({ saveUniverse: vi.fn(), deleteUniverse: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("../actions", () => actions);
vi.mock("sonner", () => ({ toast }));

const MAGIC: UniverseSummary = {
  id: "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60",
  name: "Magie",
  tagline: "Clair de lune et rituels",
  accent: "orchid",
  illustration: "routine-soir",
  routines: 1,
  habits: 2,
};
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.clearAllMocks();
  actions.saveUniverse.mockResolvedValue({ ok: true });
  actions.deleteUniverse.mockResolvedValue({ ok: true });
});

describe("UniverseList", () => {
  it("montre chaque univers et ce qu'il rassemble", () => {
    render(<UniverseList universes={[MAGIC]} />);
    const card = within(screen.getByRole("listitem"));
    expect(card.getByRole("heading", { name: "Magie" })).toBeInTheDocument();
    expect(card.getByText("Clair de lune et rituels")).toBeInTheDocument();
    expect(card.getByText(/^1\sroutine · 2\shabitudes$/)).toHaveClass("bg-orchid");
  });

  it("invite à créer le premier", () => {
    render(<UniverseList universes={[]} />);
    expect(screen.getByText("Ton premier univers t'attend")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Créer un univers" })).toBeInTheDocument();
  });

  it("crée un univers, puis se referme", async () => {
    render(<UniverseList universes={[]} />);
    press("Créer un univers");
    press("Créer l'univers");
    expect(await screen.findByText("Donne un nom à ton univers.")).toBeInTheDocument();
    expect(actions.saveUniverse).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Dimanche" } });
    press("Tasse fumante");
    press("Or");
    // Toucher le choix actif ne le retire pas.
    press("Or");
    press("Créer l'univers");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Univers créé."));
    expect(actions.saveUniverse).toHaveBeenCalledExactlyOnceWith({
      id: null,
      name: "Dimanche",
      tagline: "",
      accent: "gold",
      illustration: "inspiration-tasse",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("garde la saisie quand le serveur refuse", async () => {
    actions.saveUniverse.mockResolvedValue({ ok: false, error: "Cet univers n'existe plus." });
    render(<UniverseList universes={[MAGIC]} />);
    press("Magie");
    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Lune" } });
    press("Enregistrer");
    expect(await screen.findByText("Cet univers n'existe plus.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nom")).toHaveValue("Lune");
  });

  it("demande avant de supprimer, et rassure sur ce qui reste", async () => {
    render(<UniverseList universes={[MAGIC]} />);
    press("Magie");
    press("Supprimer l'univers");
    expect(await screen.findByText("Supprimer « Magie » ?")).toBeInTheDocument();
    expect(screen.getByText(/Tes routines et tes habitudes restent/)).toBeInTheDocument();
    expect(document.querySelector('[data-slot="dialog-overlay"]')).toBeInTheDocument();
    expect(actions.deleteUniverse).not.toHaveBeenCalled();
    press("Supprimer");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Univers supprimé."));
    expect(actions.deleteUniverse).toHaveBeenCalledExactlyOnceWith({ id: MAGIC.id });
  });
});
