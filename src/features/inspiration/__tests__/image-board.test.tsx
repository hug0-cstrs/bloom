import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageBoard } from "../image-board";
import { tileRatio, toColumns, type InspirationImage } from "../images";

const mocks = vi.hoisted(() => ({
  deleteInspiration: vi.fn(),
  restoreImage: vi.fn(),
  prepareImage: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("../actions", () => mocks);
vi.mock("@/lib/images/prepare", () => mocks);
vi.mock("next/navigation", () => {
  const router = { refresh: mocks.refresh };
  return { useRouter: () => router };
});
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

const image = (index: number): InspirationImage => ({
  id: `9a0e2c1a-9b7d-4c5e-8f6a-${String(index).padStart(12, "0")}`,
  width: 1200,
  height: 1600,
  createdAt: "2026-12-26T07:15:00+00:00",
});
const many = (count: number) => Array.from({ length: count }, (_, index) => image(index));

const send = vi.fn<typeof fetch>();
/** La fin de la grille arrive à l'écran. */
let reach: () => void = () => undefined;

/** jsdom ne lit pas le CSS : la grille du téléphone est la première des deux. */
const phone = () => {
  const grid = screen.getByRole("region", { name: "Mes images" });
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
  mocks.deleteInspiration.mockResolvedValue({ ok: true });
  mocks.restoreImage.mockResolvedValue({ ok: true });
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
    render(<ImageBoard images={[]} />);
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
    render(<ImageBoard images={[]} />);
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
    render(<ImageBoard images={[]} />);
    await pick("abimee.jpg", "ciel.jpg");
    expect(send).toHaveBeenCalledTimes(2);
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      "Cette image n'a pas pu être lue. Essaie avec une autre.",
    );
    expect(document.querySelectorAll(".lg\\:hidden li")).toHaveLength(1);
  });

  it("ne dépasse pas 500 inspirations", async () => {
    render(<ImageBoard images={many(499)} />);
    await pick("a.jpg", "b.jpg");
    expect(send).toHaveBeenCalledOnce();
    expect(toast.error).toHaveBeenCalledWith("500 inspirations au plus.");
  });
});

it("montre la suite quand la fin de la grille approche", () => {
  render(<ImageBoard images={many(60)} />);
  const count = () => phone().getAllByRole("button", { name: /^Agrandir l'image/ }).length;
  expect(count()).toBe(24);
  act(() => reach());
  expect(count()).toBe(48);
  fireEvent.click(screen.getByRole("button", { name: "Voir plus d'images" }));
  expect(count()).toBe(60);
  expect(screen.queryByRole("button", { name: "Voir plus d'images" })).toBeNull();
});

it("supprime depuis l'image en grand, puis la remet telle quelle", async () => {
  const view = render(<ImageBoard images={many(3)} />);
  fireEvent.click(phone().getByRole("button", { name: "Agrandir l'image 2" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Image 2 sur 3");
  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Supprimer cette image" })),
  );
  expect(mocks.deleteInspiration).toHaveBeenCalledExactlyOnceWith({ id: image(1).id });
  view.rerender(<ImageBoard images={[image(0), image(2)]} />);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("Image supprimée.");
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Annuler" })));
  expect(mocks.restoreImage).toHaveBeenCalledExactlyOnceWith(image(1));
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});
