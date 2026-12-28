import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RETRY_DELAY, SAVE_DELAY } from "@/lib/autosaver";
import { BookmarkButton } from "../bookmark-button";
import { excerpt, readNoteDraft, writeNoteDraft } from "../marks";
import { NoteField } from "../note-field";

const mocks = vi.hoisted(() => ({ setFavoritePage: vi.fn(), saveNote: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("../actions", () => mocks);
vi.mock("sonner", () => ({ toast }));

const OWNER = "11111111-1111-4111-8111-111111111111";
const PAGE = "pierres-cristaux/amethyste";
const note = (saved = "") => (
  <NoteField owner={OWNER} page={PAGE} title="Améthyste" saved={saved} />
);
const field = () =>
  screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Ma note : Améthyste" });
const write = (value: string) => fireEvent.change(field(), { target: { value } });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  localStorage.clear();
  Object.values(mocks).forEach((action) => action.mockResolvedValue({ ok: true }));
});
afterEach(() => vi.useRealTimers());

describe("marque-page", () => {
  const button = () => screen.getByRole("button", { name: "Marque-page : Améthyste" });

  it("se pose d'un geste", async () => {
    render(<BookmarkButton page={PAGE} title="Améthyste" favorite={false} />);
    expect(button()).toHaveAttribute("aria-pressed", "false");
    await act(async () => fireEvent.click(button()));
    expect(mocks.setFavoritePage).toHaveBeenCalledWith({ page: PAGE, favorite: true });
  });

  it("revient à son état et le dit si l'envoi échoue", async () => {
    mocks.setFavoritePage.mockRejectedValue(new Error("offline"));
    render(<BookmarkButton page={PAGE} title="Améthyste" favorite />);
    await act(async () => fireEvent.click(button()));
    expect(button()).toHaveAttribute("aria-pressed", "true");
    expect(toast.error).toHaveBeenCalledOnce();
  });
});

describe("note", () => {
  it("s'enregistre après une pause, puis quitte l'appareil", async () => {
    render(note());
    write("Offerte");
    write("Offerte par Zoé");
    expect(readNoteDraft(OWNER, PAGE)).toBe("Offerte par Zoé");
    await wait(SAVE_DELAY);
    expect(mocks.saveNote.mock.calls).toEqual([
      [{ owner: OWNER, page: PAGE, content: "Offerte par Zoé" }],
    ]);
    expect(screen.getByText("Enregistré")).toBeInTheDocument();
    expect(readNoteDraft(OWNER, PAGE)).toBeNull();
  });

  it("reste sur l'appareil sans connexion, puis repart", async () => {
    mocks.saveNote.mockRejectedValueOnce(new Error("offline"));
    render(note());
    write("À la mer");
    await wait(SAVE_DELAY);
    expect(screen.getByRole("status")).toHaveTextContent("gardée sur cet appareil");
    expect(readNoteDraft(OWNER, PAGE)).toBe("À la mer");
    await wait(RETRY_DELAY);
    expect(mocks.saveNote).toHaveBeenCalledTimes(2);
    expect(readNoteDraft(OWNER, PAGE)).toBeNull();
  });

  it("retrouve et envoie ce qui attendait, sans lire le brouillon d'un autre compte", async () => {
    writeNoteDraft(OWNER, PAGE, "Pas encore partie");
    writeNoteDraft("autre", PAGE, "Pas à moi");
    render(note("Ancienne"));
    expect(field()).toHaveValue("Pas encore partie");
    await wait(0);
    expect(mocks.saveNote).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Pas encore partie" }),
    );
    expect(readNoteDraft("autre", PAGE)).toBe("Pas à moi");
  });

  it("suit une modification faite ailleurs, sauf pendant l'écriture", () => {
    const { rerender } = render(note("Un"));
    rerender(note("Deux"));
    expect(field()).toHaveValue("Deux");
    write("Trois");
    rerender(note("Quatre"));
    expect(field()).toHaveValue("Trois");
  });
});

describe("extrait", () => {
  it("tient sur une ligne, coupé entre deux mots", () => {
    expect(excerpt("  Trouvée\n\nà Collioure ")).toBe("Trouvée à Collioure");
    const long = excerpt("quartz ".repeat(30));
    expect(long.length).toBeLessThanOrEqual(91);
    expect(long).toMatch(/quartz…$/);
    expect(excerpt("a".repeat(200))).toHaveLength(91);
  });
});
