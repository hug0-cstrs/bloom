import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RITUALS } from "@/features/moon/view";
import { getChapters, getPage } from "../library";
import { RitualPlayer, type RitualPlay } from "../ritual-player";

const router = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const RITUAL: RitualPlay = {
  title: "Semer à la nouvelle lune",
  href: "/grimoire/rituels/nouvelle-lune",
  illustration: "routine-soir",
  steps: ["Regarde le ciel.", "Note une envie.", "Plie la feuille."],
  farewell: "Tes graines sont semées.",
  journal: "intention",
};
const tap = (name: string) =>
  act(async () => fireEvent.click(screen.getByRole("button", { name })));

afterEach(() => vi.clearAllMocks());

describe("RitualPlayer", () => {
  it("avance, revient, puis propose d'écrire une page du bon type", async () => {
    render(<RitualPlayer ritual={RITUAL} />);
    expect(screen.getByText("Étape 1 sur 3")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Précédent" })).toBeNull();

    await tap("Suivant");
    expect(await screen.findByRole("heading", { name: "Note une envie." })).toHaveFocus();
    await tap("Précédent");
    expect(await screen.findByRole("heading", { name: "Regarde le ciel." })).toHaveFocus();

    await tap("Suivant");
    await screen.findByRole("heading", { name: "Note une envie." });
    await tap("Suivant");
    await screen.findByRole("heading", { name: "Plie la feuille." });
    await tap("Terminé");
    expect(await screen.findByRole("heading", { name: "Rituel accompli" })).toHaveFocus();
    expect(screen.getByText("Tes graines sont semées.")).toBeInTheDocument();

    await tap("Écrire dans mon journal");
    expect(router.replace).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^\/journal\/[0-9a-f-]{36}\?type=intention$/),
    );
  });

  it("se ferme vers la fiche quand il a été ouvert directement", async () => {
    render(<RitualPlayer ritual={RITUAL} />);
    await tap("Fermer le rituel");
    expect(router.push).toHaveBeenCalledExactlyOnceWith(RITUAL.href);
  });
});

describe("rituels jouables", () => {
  it("les deux rituels suggérés par la page Lune se jouent", () => {
    for (const slug of Object.values(RITUALS)) {
      expect(getPage("rituels", slug)?.ritual?.steps).toHaveLength(4);
    }
  });

  it("un rituel qui se joue ne demande aucune précaution : le lecteur n'en montre pas", () => {
    const playable = getChapters().flatMap(({ pages }) => pages.filter(({ ritual }) => ritual));
    expect(playable.filter(({ precautions }) => precautions.risks.length > 0)).toEqual([]);
  });
});
