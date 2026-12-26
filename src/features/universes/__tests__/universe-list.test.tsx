import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UniverseSummary } from "../queries";
import { ComposeUniverse } from "../compose-universe";
import { EditUniverse } from "../edit-universe";
import { UniverseList } from "../universe-list";

const actions = vi.hoisted(() => ({
  saveUniverse: vi.fn(),
  deleteUniverse: vi.fn(),
  setUniverseItems: vi.fn(),
}));
const replace = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("../actions", () => actions);
vi.mock("sonner", () => ({ toast }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const MAGIC: UniverseSummary = {
  id: "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60",
  name: "Magie",
  tagline: "Clair de lune et rituels",
  accent: "orchid",
  illustration: "routine-soir",
  cover: null,
  routines: 1,
  habits: 2,
  inspirations: 0,
  latest: [],
};
const COVER = "9a0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f61";
const images = () => [...document.querySelectorAll("img")].map((img) => img.getAttribute("src"));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.clearAllMocks();
  actions.saveUniverse.mockResolvedValue({ ok: true });
  actions.deleteUniverse.mockResolvedValue({ ok: true });
  actions.setUniverseItems.mockResolvedValue({ ok: true });
});

describe("UniverseList", () => {
  it("montre chaque univers et ce qu'il rassemble", () => {
    render(<UniverseList universes={[MAGIC]} />);
    const card = within(screen.getByRole("listitem"));
    expect(card.getByRole("heading", { name: "Magie" })).toBeInTheDocument();
    expect(card.getByRole("link", { name: "Magie" })).toHaveAttribute(
      "href",
      `/univers/${MAGIC.id}`,
    );
    expect(card.getByText("Clair de lune et rituels")).toBeInTheDocument();
    expect(card.getByText(/^1\sroutine · 2\shabitudes$/)).toHaveClass("bg-orchid");
  });

  it("montre ses dernières images, et la sienne en couverture", () => {
    render(
      <UniverseList
        universes={[{ ...MAGIC, cover: COVER, inspirations: 12, latest: ["a", "b"] }]}
      />,
    );
    expect(screen.getByText(/· 12\sinspirations$/)).toBeInTheDocument();
    expect(images()).toEqual([
      `/api/inspiration/images/${COVER}`,
      "/api/inspiration/images/a?taille=vignette",
      "/api/inspiration/images/b?taille=vignette",
    ]);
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
      keepCover: false,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("garde la saisie quand le serveur refuse", async () => {
    actions.saveUniverse.mockResolvedValue({ ok: false, error: "Tu as déjà 20 univers." });
    render(<UniverseList universes={[MAGIC]} />);
    press("Créer un univers");
    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Lune" } });
    press("Créer l'univers");
    expect(await screen.findByText("Tu as déjà 20 univers.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nom")).toHaveValue("Lune");
  });
});

describe("EditUniverse", () => {
  const universe = {
    id: MAGIC.id,
    name: MAGIC.name,
    tagline: MAGIC.tagline,
    accent: MAGIC.accent,
    illustration: MAGIC.illustration,
    cover: COVER,
  };
  const kept: Partial<typeof universe> = { ...universe };
  delete kept.cover;

  it("modifie l'univers sans quitter sa page", async () => {
    render(<EditUniverse universe={universe} />);
    press("Modifier l'univers");
    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Lune" } });
    press("Enregistrer");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Univers enregistré."));
    expect(actions.saveUniverse).toHaveBeenCalledExactlyOnceWith({
      ...kept,
      name: "Lune",
      keepCover: true,
    });
    expect(replace).not.toHaveBeenCalled();
  });

  it("revient à une aquarelle à la place de l'image en couverture", async () => {
    render(<EditUniverse universe={universe} />);
    press("Modifier l'univers");
    expect(screen.getByRole("button", { name: "Ton image" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    press("Tasse fumante");
    press("Enregistrer");
    await waitFor(() =>
      expect(actions.saveUniverse).toHaveBeenCalledExactlyOnceWith({
        ...kept,
        illustration: "inspiration-tasse",
        keepCover: false,
      }),
    );
  });

  it("demande avant de supprimer, rassure sur ce qui reste, puis revient à la liste", async () => {
    render(<EditUniverse universe={universe} />);
    press("Modifier l'univers");
    press("Supprimer l'univers");
    expect(await screen.findByText("Supprimer « Magie » ?")).toBeInTheDocument();
    expect(
      screen.getByText(/Tes routines, tes habitudes et tes inspirations restent/),
    ).toBeInTheDocument();
    expect(document.querySelector('[data-slot="dialog-overlay"]')).toBeInTheDocument();
    expect(actions.deleteUniverse).not.toHaveBeenCalled();
    press("Supprimer");
    await waitFor(() => expect(replace).toHaveBeenCalledExactlyOnceWith("/univers"));
    expect(toast.success).toHaveBeenCalledWith("Univers supprimé.");
    expect(actions.deleteUniverse).toHaveBeenCalledExactlyOnceWith({ id: MAGIC.id });
  });

  it("reste sur la page quand la suppression échoue", async () => {
    actions.deleteUniverse.mockResolvedValue({ ok: false, error: "Réessaie dans un instant." });
    render(<EditUniverse universe={universe} />);
    press("Modifier l'univers");
    press("Supprimer l'univers");
    await screen.findByText("Supprimer « Magie » ?");
    press("Supprimer");
    expect(await screen.findByText("Réessaie dans un instant.")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("ComposeUniverse", () => {
  const props = {
    id: MAGIC.id,
    primary: false,
    routines: [
      { id: "routine-soir", name: "Soir", chosen: true },
      { id: "routine-matin", name: "Matin", chosen: false },
    ],
    habits: [{ id: "habit-lecture", name: "Lecture", chosen: false }],
  };
  const box = (name: string) => screen.getByRole("checkbox", { name });

  it("coche ce que l'univers contient déjà et enregistre tout en une fois", async () => {
    render(<ComposeUniverse {...props} />);
    press("Composer cet univers");
    expect(box("Soir")).toBeChecked();
    expect(box("Matin")).not.toBeChecked();
    fireEvent.click(box("Soir"));
    fireEvent.click(box("Matin"));
    fireEvent.click(box("Lecture"));
    press("Enregistrer");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Univers enregistré."));
    expect(actions.setUniverseItems).toHaveBeenCalledExactlyOnceWith({
      id: MAGIC.id,
      routines: ["routine-matin"],
      habits: ["habit-lecture"],
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("garde les choix quand le serveur refuse", async () => {
    actions.setUniverseItems.mockResolvedValue({ ok: false, error: "Cet univers n'existe plus." });
    render(<ComposeUniverse {...props} />);
    press("Composer cet univers");
    fireEvent.click(box("Lecture"));
    press("Enregistrer");
    expect(await screen.findByText("Cet univers n'existe plus.")).toBeInTheDocument();
    expect(box("Lecture")).toBeChecked();
  });

  it("invite à créer une routine quand il n'y a rien à ranger", () => {
    render(<ComposeUniverse {...props} routines={[]} habits={[]} />);
    press("Composer cet univers");
    expect(screen.getByRole("link", { name: "Créer une routine" })).toHaveAttribute(
      "href",
      "/routines/nouvelle",
    );
    expect(screen.queryByRole("button", { name: "Enregistrer" })).not.toBeInTheDocument();
  });
});
