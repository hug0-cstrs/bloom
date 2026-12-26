import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FULL,
  placesNote,
  tileRatio,
  toColumns,
  type Inspiration,
  type InspirationImage,
  type InspirationQuote,
} from "../images";
import { InspirationBoard } from "../inspiration-board";
import { UniverseInspirations } from "../universe-inspirations";

const mocks = vi.hoisted(() => ({
  deleteInspiration: vi.fn(),
  restoreInspiration: vi.fn(),
  saveQuote: vi.fn(),
  setInspirationCovers: vi.fn(),
  setInspirationFavorite: vi.fn(),
  setInspirationUniverses: vi.fn(),
  prepareImage: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("../actions", () => mocks);
vi.mock("@/lib/images/prepare", () => mocks);
vi.mock("next/navigation", () => {
  const router = { refresh: mocks.refresh };
  return { useRouter: () => router };
});
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const image = (index: number): InspirationImage => ({
  id: `9a0e2c1a-9b7d-4c5e-8f6a-${String(index).padStart(12, "0")}`,
  width: 1200,
  height: 1600,
  createdAt: "2026-12-26T07:15:00+00:00",
  favorite: false,
  universes: [],
  covers: [],
  kind: "image",
});
const quote: InspirationQuote = {
  id: "4c1d9c40-2f3e-4a5b-9c8d-7e6f5a4b3c2d",
  kind: "quote",
  quote: "Fleuris là où tu es plantée.",
  author: "Un jardinier",
  createdAt: "2026-12-26T08:00:00+00:00",
  favorite: false,
  universes: [],
  covers: [],
};
const MAGIE = { id: "6b1d9c40-2f3e-4a5b-9c8d-7e6f5a4b3c2d", name: "Magie" };
const NATURE = { id: "7b1d9c40-2f3e-4a5b-9c8d-7e6f5a4b3c2d", name: "Nature" };
const board = (inspirations: Inspiration[]) => (
  <InspirationBoard inspirations={inspirations} universes={[MAGIE, NATURE]} />
);
const many = (count: number) => Array.from({ length: count }, (_, index) => image(index));

const send = vi.fn<typeof fetch>();
/** La fin de la grille arrive à l'écran. */
let reach: () => void = () => undefined;

/** jsdom ne lit pas le CSS : la grille du téléphone est la première des deux. */
const phone = () => {
  const grid = screen.getByRole("region", { name: "Mes inspirations" });
  return within(grid.querySelector<HTMLElement>(".lg\\:hidden")!);
};
const pick = (...names: string[]) =>
  act(async () => {
    fireEvent.change(screen.getByLabelText("Choisir des images"), {
      target: { files: names.map((name) => new File([name], name, { type: "image/jpeg" })) },
    });
  });
const sentIds = () => send.mock.calls.map(([, init]) => (init!.body as FormData).get("id"));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        reach = () => callback([{ isIntersecting: true }]);
      }
      observe() {}
      disconnect() {}
    },
  );
  send.mockImplementation(async () => Response.json({ ok: true }));
  mocks.prepareImage.mockImplementation(async (file: File) => ({
    photo: file,
    thumb: file,
    preview: `data:image/jpeg,${file.name}`,
    ratio: 0.75,
  }));
  for (const action of [
    mocks.deleteInspiration,
    mocks.restoreInspiration,
    mocks.saveQuote,
    mocks.setInspirationCovers,
    mocks.setInspirationFavorite,
    mocks.setInspirationUniverses,
  ]) {
    action.mockResolvedValue({ ok: true });
  }
});
afterEach(() => vi.unstubAllGlobals());

describe("toColumns", () => {
  const ratios = [1, 0.5, 2, 1, 0.75, 1.5].map((ratio, id) => ({ id, ratio }));

  it("remplit la colonne la plus courte, sans jamais déplacer les premières", () => {
    const [left, right] = toColumns(ratios, 2);
    expect(left!.map(({ id }) => id)).toEqual([0, 2, 3, 5]);
    expect(right!.map(({ id }) => id)).toEqual([1, 4]);
    const fewer = toColumns(ratios.slice(0, 4), 2);
    fewer.forEach((column, index) =>
      expect(toColumns(ratios, 2)[index]!.slice(0, column.length)).toEqual(column),
    );
  });

  it("limite les images très étirées", () => {
    expect([0.1, 1, 5].map(tileRatio)).toEqual([0.6, 1, 1.8]);
  });
});

describe("ajouter", () => {
  it("invite à commencer, puis envoie une à une et montre la dernière en tête", async () => {
    render(board([]));
    expect(screen.getByRole("heading", { name: "Tes images à rêver" })).toBeInTheDocument();
    await pick("ciel.jpg", "robe.jpg");
    expect(send.mock.calls.map(([url]) => url)).toEqual(Array(2).fill("/api/inspiration/images"));
    expect(new Set(sentIds()).size).toBe(2);
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
    const sources = [...document.querySelectorAll(".lg\\:hidden img")].map((img) =>
      img.getAttribute("src"),
    );
    expect(sources).toEqual(["data:image/jpeg,robe.jpg", "data:image/jpeg,ciel.jpg"]);
  });

  it("sans connexion, prévient une fois et renvoie tout d'un seul geste", async () => {
    send.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(board([]));
    await pick("a.jpg", "b.jpg", "c.jpg");
    expect(send).toHaveBeenCalledOnce();
    expect(toast.error).toHaveBeenCalledOnce();
    const retries = phone().getAllByRole("button", { name: /^Réessayer d'envoyer l'image/ });
    expect(retries).toHaveLength(3);
    await act(async () => fireEvent.click(retries[0]!));
    expect(send).toHaveBeenCalledTimes(4);
    expect(new Set(sentIds()).size).toBe(3);
  });

  it("écarte une image refusée par le serveur et envoie les autres", async () => {
    send.mockResolvedValueOnce(Response.json({ error: "Illisible." }, { status: 400 }));
    render(board([]));
    await pick("abimee.jpg", "ciel.jpg");
    expect(send).toHaveBeenCalledTimes(2);
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      "Cette image n'a pas pu être lue. Essaie avec une autre.",
    );
    expect(document.querySelectorAll(".lg\\:hidden li")).toHaveLength(1);
  });

  it("n'envoie que ce qui tient, et le dit", async () => {
    render(board(many(499)));
    expect(screen.getByText("Il te reste une place sur 500.")).toBeInTheDocument();
    await pick("a.jpg", "b.jpg");
    expect(send).toHaveBeenCalledOnce();
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      "Il ne restait qu'une place : seule la première image est ajoutée.",
    );
  });

  it("explique un mur complet au lieu de proposer d'ajouter", () => {
    render(board(many(500)));
    expect(screen.getByText(FULL)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ajouter des images" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Écrire une citation" })).toBeNull();
  });

  it("ne prévient que lorsque la place vient à manquer", () => {
    expect([51, 50, 1, 0].map(placesNote)).toEqual([
      null,
      "Il te reste 50 places sur 500.",
      "Il te reste une place sur 500.",
      FULL,
    ]);
  });
});

it("montre la suite quand la fin de la grille approche", () => {
  render(board(many(60)));
  const count = () => phone().getAllByRole("button", { name: /^Agrandir l'image/ }).length;
  expect(count()).toBe(24);
  act(() => reach());
  expect(count()).toBe(48);
  fireEvent.click(screen.getByRole("button", { name: "Voir la suite" }));
  expect(count()).toBe(60);
  expect(screen.queryByRole("button", { name: "Voir la suite" })).toBeNull();
});

it("supprime depuis l'image en grand, puis la remet telle quelle", async () => {
  const kept = { ...image(1), favorite: true, universes: [MAGIE.id] };
  const view = render(board([image(0), kept, image(2)]));
  fireEvent.click(phone().getByRole("button", { name: "Agrandir l'image 2, favorite" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Image 2 sur 3");
  fireEvent.click(screen.getByRole("button", { name: "Actions sur cette image" }));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Supprimer" })));
  expect(mocks.deleteInspiration).toHaveBeenCalledExactlyOnceWith({ id: kept.id });
  view.rerender(board([image(0), image(2)]));
  expect(screen.queryByText("Image 2 sur 3")).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("Image supprimée.");
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Annuler" })));
  expect(mocks.restoreInspiration).toHaveBeenCalledExactlyOnceWith(kept);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

describe("onglets et univers", () => {
  const all = [
    { ...quote, universes: [NATURE.id] },
    { ...image(1), universes: [MAGIE.id] },
    { ...image(2), favorite: true },
  ];
  const seen = () =>
    phone()
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label") ?? button.textContent);
  const filters = () =>
    within(screen.getByRole("group", { name: "Filtrer par univers" }))
      .getAllByRole("button")
      .map((button) => button.textContent);

  it("range tout, les citations et les favoris dans trois onglets", () => {
    render(board(all));
    expect(seen()).toHaveLength(3);
    fireEvent.click(screen.getByRole("tab", { name: "Citations" }));
    expect(document.querySelectorAll('[role="tabpanel"]')).toHaveLength(1);
    expect(screen.getByRole("tabpanel", { name: "Citations" })).toBeInTheDocument();
    expect(seen()).toEqual(["«\u00a0Fleuris là où tu es plantée.\u00a0»Un jardinier"]);
    fireEvent.click(screen.getByRole("tab", { name: "Favoris" }));
    expect(seen()).toEqual(["Agrandir l'image 1, favorite"]);
  });

  it("ne propose que les univers qui ont quelque chose à montrer", () => {
    render(board(all));
    expect(filters()).toEqual(["Tout", "Magie", "Nature"]);
    fireEvent.click(screen.getByRole("button", { name: "Magie" }));
    expect(seen()).toEqual(["Agrandir l'image 1"]);
    // Rien de Magie parmi les citations : l'onglet montre tout, sans écran vide.
    fireEvent.click(screen.getByRole("tab", { name: "Citations" }));
    expect(filters()).toEqual(["Tout", "Nature"]);
    expect(seen()).toHaveLength(1);
  });

  it("range dans l'univers affiché ce qu'on y ajoute", async () => {
    render(board(all));
    fireEvent.click(screen.getByRole("button", { name: "Magie" }));
    expect(screen.getByText(/^Ce que tu ajoutes ici rejoint «\sMagie\s»\.$/)).toBeInTheDocument();
    await pick("ciel.jpg");
    expect((send.mock.calls[0]![1]!.body as FormData).get("universe")).toBe(MAGIE.id);
    expect(document.querySelectorAll(".lg\\:hidden li")).toHaveLength(2);
    // Vue complète : rien n'est rangé à sa place.
    fireEvent.click(screen.getByRole("button", { name: "Tout" }));
    await pick("robe.jpg");
    expect((send.mock.calls[1]![1]!.body as FormData).get("universe")).toBeNull();
    expect(document.querySelectorAll(".lg\\:hidden li")).toHaveLength(5);
  });

  it("s'ouvre sur l'univers d'où l'on vient, même vide", () => {
    render(<InspirationBoard inspirations={all} universes={[MAGIE, NATURE]} start={MAGIE.id} />);
    expect(seen()).toEqual(["Agrandir l'image 1"]);
    fireEvent.click(screen.getByRole("button", { name: "Tout" }));
    expect(seen()).toHaveLength(3);
  });

  it("invite à remplir un univers vide", () => {
    render(<InspirationBoard inspirations={[]} universes={[MAGIE]} start={MAGIE.id} />);
    expect(
      screen.getByRole("heading", { name: "Cet univers attend ses images" }),
    ).toBeInTheDocument();
  });

  it("invite quand un onglet est vide", () => {
    render(board([image(1)]));
    fireEvent.click(screen.getByRole("tab", { name: "Citations" }));
    expect(screen.getByRole("heading", { name: "Tes mots à garder" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Favoris" }));
    expect(screen.getByRole("heading", { name: "Pas encore de favori" })).toBeInTheDocument();
  });
});

describe("la feuille d'une inspiration", () => {
  it("s'ouvre à l'appui long, sans agrandir l'image", () => {
    vi.useFakeTimers();
    try {
      render(board([image(1)]));
      const tile = phone().getByRole("button", { name: "Agrandir l'image 1" });
      fireEvent.pointerDown(tile, { button: 0 });
      act(() => vi.advanceTimersByTime(500));
      fireEvent.pointerUp(tile);
      fireEvent.click(tile, { detail: 1 });
    } finally {
      vi.useRealTimers();
    }
    expect(screen.getByRole("dialog", { name: "Ton image" })).toBeInTheDocument();
    expect(screen.queryByText("Image 1 sur 1")).toBeNull();
  });

  it("ajoute aux favoris", async () => {
    render(board([quote]));
    fireEvent.click(phone().getByRole("button", { name: /Fleuris/ }));
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Ajouter aux favoris" })),
    );
    expect(mocks.setInspirationFavorite).toHaveBeenCalledExactlyOnceWith({
      id: quote.id,
      favorite: true,
    });
    expect(toast.success).toHaveBeenCalledWith("Ajoutée à tes favoris.");
  });

  it("range dans des univers", async () => {
    render(board([{ ...quote, universes: [MAGIE.id] }]));
    fireEvent.click(phone().getByRole("button", { name: /Fleuris/ }));
    const sheet = within(screen.getByRole("dialog"));
    expect(sheet.getByText("Dans Magie")).toBeInTheDocument();
    fireEvent.click(sheet.getByRole("button", { name: "Ranger dans un univers" }));
    expect(sheet.getByRole("heading", { name: "Ranger dans un univers" })).toHaveFocus();
    expect(sheet.getByRole("checkbox", { name: "Magie" })).toBeChecked();
    fireEvent.click(sheet.getByRole("checkbox", { name: "Magie" }));
    fireEvent.click(sheet.getByRole("checkbox", { name: "Nature" }));
    await act(async () => fireEvent.click(sheet.getByRole("button", { name: "Enregistrer" })));
    expect(mocks.setInspirationUniverses).toHaveBeenCalledExactlyOnceWith({
      id: quote.id,
      universes: [NATURE.id],
    });
  });

  it("modifie une citation", async () => {
    render(board([quote]));
    fireEvent.click(phone().getByRole("button", { name: /Fleuris/ }));
    fireEvent.click(screen.getByRole("button", { name: "Modifier" }));
    fireEvent.change(screen.getByLabelText("Citation"), { target: { value: "Respire." } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Enregistrer" })));
    expect(mocks.saveQuote).toHaveBeenCalledExactlyOnceWith({
      id: quote.id,
      quote: "Respire.",
      author: "Un jardinier",
      universe: null,
    });
  });

  it("met une image en couverture, jamais une citation", async () => {
    const words = render(board([quote]));
    fireEvent.click(phone().getByRole("button", { name: /Fleuris/ }));
    expect(screen.queryByRole("button", { name: "Mettre en couverture" })).toBeNull();
    words.unmount();
    render(board([{ ...image(1), covers: [MAGIE.id] }]));
    fireEvent.contextMenu(phone().getByRole("button", { name: "Agrandir l'image 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Mettre en couverture" }));
    expect(screen.getByRole("checkbox", { name: "Magie" })).toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "Nature" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Enregistrer" })));
    expect(mocks.setInspirationCovers).toHaveBeenCalledExactlyOnceWith({
      id: image(1).id,
      universes: [MAGIE.id, NATURE.id],
    });
  });

  it("copie la citation là où le partage n'existe pas", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, share: undefined, clipboard: { writeText } });
    render(board([quote]));
    fireEvent.click(phone().getByRole("button", { name: /Fleuris/ }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Partager" })));
    expect(writeText).toHaveBeenCalledWith(
      "«\u00a0Fleuris là où tu es plantée.\u00a0»\nUn jardinier",
    );
    expect(toast.success).toHaveBeenCalledWith("Citation copiée.");
  });
});

it("écrit une citation, et garde le même identifiant après une coupure", async () => {
  mocks.saveQuote.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  render(board([]));
  fireEvent.click(screen.getByRole("button", { name: "Écrire une citation" }));
  const submit = () =>
    act(async () => fireEvent.click(screen.getByRole("button", { name: "Ajouter la citation" })));
  await submit();
  expect(screen.getByRole("alert")).toHaveTextContent("Écris d'abord ta citation.");
  expect(mocks.saveQuote).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Citation"), { target: { value: "Respire." } });
  await submit();
  expect(screen.getByRole("alert")).toHaveTextContent(/Pas de connexion/);
  await submit();
  const [first, second] = mocks.saveQuote.mock.calls.map(([input]) => input);
  expect(first).toEqual({ id: expect.any(String), quote: "Respire.", author: "", universe: null });
  expect(second).toEqual(first);
});

describe("la page d'un univers", () => {
  const section = (inspirations: Inspiration[]) => (
    <UniverseInspirations
      universe={MAGIE.id}
      inspirations={inspirations}
      universes={[MAGIE, NATURE]}
    />
  );

  it("montre les six dernières, et mène au mur de cet univers", () => {
    render(section(many(8)));
    expect(phone().getAllByRole("button")).toHaveLength(6);
    expect(screen.getByRole("link", { name: "Tout voir : Mes inspirations" })).toHaveAttribute(
      "href",
      `/inspiration?univers=${MAGIE.id}`,
    );
    // En grand, on passe de l'une à l'autre parmi toutes celles de l'univers.
    fireEvent.click(phone().getByRole("button", { name: "Agrandir l'image 6" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Image 6 sur 8");
  });

  it("invite à en ajouter", () => {
    render(section([]));
    expect(screen.getByRole("link", { name: "Ajouter des inspirations" })).toHaveAttribute(
      "href",
      `/inspiration?univers=${MAGIE.id}`,
    );
  });
});
