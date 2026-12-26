import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PagePhotos } from "../page-photos";
import type { Photo } from "../photos";

const mocks = vi.hoisted(() => ({
  deletePhoto: vi.fn(),
  restorePhoto: vi.fn(),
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

const ENTRY = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const photo = (index: number): Photo => ({
  id: `9a0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f6${index}`,
  width: 1600,
  height: 1200,
  createdAt: `2026-12-24T07:15:0${index}+00:00`,
});

const createPage = vi.fn();
const send = vi.fn<typeof fetch>();
const show = (photos: Photo[] = []) => (
  <PagePhotos entry={ENTRY} photos={photos} createPage={createPage} disabled={false} />
);
const pick = (...names: string[]) => pickWith("Choisir des photos", names);
const pickWith = (label: string, names: string[]) =>
  act(async () => {
    fireEvent.change(screen.getByLabelText(label), {
      target: { files: names.map((name) => new File([name], name, { type: "image/jpeg" })) },
    });
  });
const accepted = () => Response.json({ ok: true });
const opened = () => screen.queryAllByRole("button", { name: /^Agrandir la photo/ });
const sentId = (call = 0) => (send.mock.calls[call]![1]!.body as FormData).get("id") as string;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", send);
  createPage.mockResolvedValue(true);
  mocks.prepareImage.mockImplementation(async (file: File) => ({
    photo: file,
    thumb: file,
    preview: `data:image/jpeg,${file.name}`,
    ratio: 4 / 3,
  }));
  mocks.deletePhoto.mockResolvedValue({ ok: true });
  mocks.restorePhoto.mockResolvedValue({ ok: true });
});
afterEach(() => vi.unstubAllGlobals());

describe("ajouter", () => {
  it("crée la page d'abord, envoie, puis garde l'aperçu sans clignoter", async () => {
    let finish: (response: Response) => void = () => undefined;
    send.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    const view = render(show());
    await pick("ciel.jpg");
    expect(createPage.mock.invocationCallOrder[0]).toBeLessThan(send.mock.invocationCallOrder[0]!);
    expect(screen.getByRole("status")).toHaveTextContent("Envoi de la photo…");
    await act(async () => finish(accepted()));
    expect(mocks.refresh).toHaveBeenCalledOnce();

    view.rerender(show([{ ...photo(1), id: sentId() }]));
    expect(opened()).toHaveLength(1);
    expect(opened()[0]!.querySelector("img")).toHaveAttribute("src", "data:image/jpeg,ciel.jpg");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("prend une photo sur le moment, par l'appareil photo du téléphone", async () => {
    send.mockResolvedValue(accepted());
    render(show());
    const camera = screen.getByLabelText<HTMLInputElement>("Photo prise avec l'appareil");
    expect(camera).toHaveAttribute("capture", "environment");
    expect(camera).toHaveAttribute("accept", "image/*");
    const open = vi.spyOn(camera, "click");
    fireEvent.click(screen.getByRole("button", { name: "Prendre une photo" }));
    expect(open).toHaveBeenCalledOnce();
    await pickWith("Photo prise avec l'appareil", ["instant.jpg"]);
    expect(send).toHaveBeenCalledOnce();
  });

  it("ne dépasse pas 6 photos et le dit", async () => {
    send.mockImplementation(async () => accepted());
    render(show([1, 2, 3, 4].map(photo)));
    await pick("a.jpg", "b.jpg", "c.jpg");
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(toast.error).toHaveBeenCalledWith(
      "Il ne restait que 2 places : seules les 2 premières photos sont ajoutées.",
    );
    expect(screen.getByText("6 photos : la page est complète.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ajouter une photo" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Prendre une photo" })).toBeNull();
  });

  it("après un échec, garde la photo et renvoie la même", async () => {
    send.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    send.mockImplementation(async () => accepted());
    render(show());
    await pick("ciel.jpg");
    const retry = screen.getByRole("button", { name: "Réessayer d'envoyer la photo 1" });
    expect(toast.error).toHaveBeenCalledOnce();
    await act(async () => fireEvent.click(retry));
    expect(sentId(1)).toBe(sentId(0));
    expect(mocks.prepareImage).toHaveBeenCalledOnce();
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("montre le refus du serveur, et la photo s'abandonne", async () => {
    send.mockResolvedValue(Response.json({ error: "Cette page n'existe plus." }, { status: 404 }));
    render(show());
    await pick("ciel.jpg");
    expect(toast.error).toHaveBeenCalledWith("Cette page n'existe plus.");
    fireEvent.click(screen.getByRole("button", { name: "Abandonner la photo 1" }));
    expect(screen.queryByRole("list")).toBeNull();
    expect(mocks.deletePhoto).not.toHaveBeenCalled();
  });

  it("n'envoie rien si la page neuve n'a pas pu être créée", async () => {
    createPage.mockResolvedValue(false);
    render(show());
    await pick("ciel.jpg");
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^Réessayer/ })).toBeInTheDocument();
  });

  it("explique une image illisible, et passe à la suivante", async () => {
    mocks.prepareImage.mockRejectedValueOnce(new Error("EncodingError"));
    send.mockImplementation(async () => accepted());
    render(show());
    await pick("abimee.jpg", "ciel.jpg");
    await waitFor(() => expect(send).toHaveBeenCalledOnce());
    expect(toast.error).toHaveBeenCalledWith(
      "Cette photo n'a pas pu être lue. Essaie avec une autre.",
    );
  });
});

describe("retirer", () => {
  it("retire depuis la photo en grand, puis la remet telle quelle", async () => {
    const view = render(show([photo(1), photo(2)]));
    fireEvent.click(opened()[1]!);
    expect(screen.getByRole("dialog")).toHaveTextContent("Photo 2 sur 2");
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Retirer cette photo" })),
    );
    expect(mocks.deletePhoto).toHaveBeenCalledExactlyOnceWith({ id: photo(2).id });

    view.rerender(show([photo(1)]));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Photo retirée.");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Annuler" })));
    expect(mocks.restorePhoto).toHaveBeenCalledExactlyOnceWith({ ...photo(2), entry: ENTRY });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
