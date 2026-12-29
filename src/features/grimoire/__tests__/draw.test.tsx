import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { drawCard } from "../actions";
import { CardFlip, type Draw } from "../card-flip";
import { getChapter } from "../library";

vi.mock("../actions", () => ({ drawCard: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const MOON: Draw = {
  key: "tarot/lune",
  title: "La Lune",
  question: "Que te murmure la nuit ?",
  href: "/grimoire/tarot/lune",
  journal: "/journal/33333333-3333-4333-8333-333333333333",
  face: <span>XVIII</span>,
};
const flip = (draw: Draw | null) => <CardFlip back={<span>Dos</span>} draw={draw} />;
const card = () => screen.queryByRole("button", { name: "Retourner ma carte du jour" });
const tap = () => act(async () => fireEvent.click(card()!));

it("la base tire parmi les cartes du grimoire, toutes et aucune autre", () => {
  const sql = readFileSync("supabase/migrations/20261229160000_tarot_draws.sql", "utf8");
  const deck = sql.split("from unnest(array[")[1]!.split("]")[0]!;
  expect([...deck.matchAll(/'([^']+)'/g)].map(([, slug]) => slug)).toEqual(
    getChapter("tarot")!.pages.map(({ slug }) => slug),
  );
});

describe("carte du jour", () => {
  beforeEach(() => {
    vi.mocked(drawCard).mockReset().mockResolvedValue({ ok: true, data: undefined });
  });

  it("attend de dos, puis donne son nom et sa question", async () => {
    const { rerender } = render(flip(null));
    expect(screen.queryByText("La Lune")).not.toBeInTheDocument();
    await tap();
    expect(drawCard).toHaveBeenCalledExactlyOnceWith({});

    rerender(flip(MOON));
    const title = await screen.findByRole("heading", { name: "La Lune" });
    expect(screen.getByText(MOON.question)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lire ma carte" })).toHaveAttribute("href", MOON.href);
    expect(screen.getByRole("link", { name: "Écrire sur cette carte" })).toHaveAttribute(
      "href",
      MOON.journal,
    );
    expect(card()).not.toBeInTheDocument();
    // Le bouton a disparu : la lecture continue au nom de la carte.
    await waitFor(() => expect(title).toHaveFocus());
  });

  it("déjà tirée, s'affiche de face sans prendre le focus", async () => {
    render(flip(MOON));
    expect(screen.getByRole("heading", { name: "La Lune" })).not.toHaveFocus();
    expect(card()).not.toBeInTheDocument();
  });

  it("ne part qu'une fois, même touchée deux fois", async () => {
    const answer = Promise.withResolvers<{ ok: true; data: undefined }>();
    vi.mocked(drawCard).mockReturnValue(answer.promise);
    render(flip(null));
    await tap();
    await tap();
    expect(drawCard).toHaveBeenCalledOnce();
    // Une transition jamais finie retiendrait celles des tests suivants.
    await act(async () => answer.resolve({ ok: true, data: undefined }));
  });

  it("reste de dos si le tirage échoue, et se retente", async () => {
    vi.mocked(drawCard).mockRejectedValueOnce(new Error("offline"));
    render(flip(null));
    await tap();
    expect(toast.error).toHaveBeenCalledOnce();
    await waitFor(() => expect(card()).toHaveAttribute("aria-disabled", "false"));
    await tap();
    expect(drawCard).toHaveBeenCalledTimes(2);
  });

  it("se remet de dos le lendemain", async () => {
    const { rerender } = render(flip(MOON));
    rerender(flip(null));
    await waitFor(() => expect(card()).toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: "La Lune" })).not.toBeInTheDocument();
  });

  it("n'attend pas plus d'une seconde une image qui n'arrive pas", async () => {
    vi.useFakeTimers();
    try {
      const decode = vi.fn(() => new Promise<void>(() => undefined));
      const slow = (
        // eslint-disable-next-line @next/next/no-img-element -- image d'essai
        <img alt="" ref={(image) => void (image && Object.assign(image, { decode }))} />
      );
      const { rerender } = render(flip(null));
      rerender(flip({ ...MOON, face: slow }));
      await act(() => vi.advanceTimersByTimeAsync(1000));
      expect(decode).toHaveBeenCalledOnce();
      expect(card()).toBeInTheDocument();
      await act(() => vi.advanceTimersByTimeAsync(300));
      expect(screen.getByRole("heading", { name: "La Lune" })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
