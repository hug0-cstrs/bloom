import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readDraft, writeDraft } from "../drafts";
import { EntryEditor } from "../entry-editor";
import { UndoDelete, UnsentPages } from "../list-parts";
import { toEntryText } from "../logic";
import { getLastDeleted, setLastDeleted } from "../trash";

const mocks = vi.hoisted(() => ({
  saveEntry: vi.fn(),
  deleteEntry: vi.fn(),
  restoreEntry: vi.fn(),
  setFavorite: vi.fn(),
  replace: vi.fn(),
}));
vi.mock("../actions", () => mocks);
vi.mock("@/features/checkins/actions", () => ({ setMood: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }));

const OWNER = "11111111-1111-4111-8111-111111111111";
const ID = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const DATE = "2026-12-24";
const note = (content: string) => toEntryText("note", { content });

type Props = Parameters<typeof EntryEditor>[0];
const props = (change: Partial<Props> = {}): Props => ({
  owner: OWNER,
  id: ID,
  date: DATE,
  saved: note(""),
  exists: false,
  favorite: false,
  photos: [],
  knownKeywords: ["Forêt", "matin"],
  mood: null,
  day: null,
  ...change,
});

const page = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Ta page" });
const write = (value: string) => fireEvent.change(page(), { target: { value } });
const online = () => act(async () => void window.dispatchEvent(new Event("online")));

beforeEach(() => {
  // Absent de jsdom.
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.clear();
  setLastDeleted(null);
  vi.clearAllMocks();
  for (const action of [mocks.saveEntry, mocks.restoreEntry, mocks.setFavorite]) {
    action.mockResolvedValue({ ok: true });
  }
});

describe("écrire", () => {
  it("enregistre et le dit", async () => {
    render(<EntryEditor {...props()} />);
    expect(screen.queryByText("Enregistré")).toBeNull();
    write("Bonjour");
    await waitFor(() => expect(screen.getByText("Enregistré")).toBeInTheDocument(), {
      timeout: 2000,
    });
    expect(mocks.saveEntry).toHaveBeenCalledOnce();
    expect(readDraft(OWNER, ID)).toBeNull();
  });

  it("hors connexion, garde le texte et l'envoie au retour du réseau", async () => {
    mocks.saveEntry.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<EntryEditor {...props()} />);
    write("Bonjour");
    await online();
    expect(screen.getByText(/gardée sur cet appareil/)).toBeInTheDocument();
    expect(readDraft(OWNER, ID)?.text.content).toBe("Bonjour");
    await online();
    expect(screen.getByText("Enregistré")).toBeInTheDocument();
    expect(readDraft(OWNER, ID)).toBeNull();
  });

  it("retrouve le brouillon de l'appareil et l'enregistre", async () => {
    writeDraft(OWNER, { id: ID, date: "2026-12-23", text: note("Écrit dans le train") });
    render(<EntryEditor {...props({ saved: note("Avant"), exists: true })} />);
    expect(page()).toHaveValue("Écrit dans le train");
    await waitFor(() =>
      expect(mocks.saveEntry).toHaveBeenCalledWith(
        expect.objectContaining({ content: "Écrit dans le train", date: "2026-12-23" }),
      ),
    );
  });

  it("enregistre une page qui n'a qu'un titre, sur une seule ligne", async () => {
    render(<EntryEditor {...props()} />);
    const title = screen.getByRole("textbox", { name: "Titre, facultatif" });
    expect(fireEvent.keyDown(title, { key: "Enter" })).toBe(false);
    fireEvent.change(title, { target: { value: "Un ciel\nrose" } });
    await online();
    expect(mocks.saveEntry).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ title: "Un ciel rose", content: "" }),
    );
  });

  it("la page d'un tirage porte sa carte et sa question, et n'existe qu'une fois écrite", async () => {
    const saved = toEntryText("tirage", { title: "La Lune" });
    render(<EntryEditor {...props({ saved, question: "Que te murmure la nuit ?" })} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Que te murmure la nuit ?");
    expect(screen.getByRole("textbox", { name: "Titre, facultatif" })).toHaveValue("La Lune");

    write("Un");
    write("");
    await online();
    expect(mocks.saveEntry).not.toHaveBeenCalled();
    expect(readDraft(OWNER, ID)).toBeNull();
    expect(screen.queryByText("Enregistré")).toBeNull();

    write("Un rêve d'eau");
    await online();
    expect(mocks.saveEntry).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        id: ID,
        type: "tirage",
        title: "La Lune",
        content: "Un rêve d'eau",
      }),
    );
    // Vidée ensuite, elle existe déjà : le vide s'enregistre aussi.
    write("");
    await online();
    expect(mocks.saveEntry).toHaveBeenCalledTimes(2);
  });

  it("sans carte, un tirage garde sa phrase de départ", () => {
    render(<EntryEditor {...props({ saved: toEntryText("tirage") })} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/cette carte me murmure/);
  });

  it("envoie ce qui reste en quittant la page", () => {
    const { unmount } = render(<EntryEditor {...props()} />);
    write("Vite");
    unmount();
    expect(mocks.saveEntry).toHaveBeenCalledOnce();
  });

  it("suit une modification faite ailleurs, sans écraser une phrase en cours", () => {
    const view = render(<EntryEditor {...props({ saved: note("Un"), exists: true })} />);
    view.rerender(<EntryEditor {...props({ saved: note("Deux"), exists: true })} />);
    expect(page()).toHaveValue("Deux");
    write("Deux et demi");
    view.rerender(<EntryEditor {...props({ saved: note("Trois"), exists: true })} />);
    expect(page()).toHaveValue("Deux et demi");
  });

  it("passe à la gratitude : trois champs, et le texte reste", () => {
    render(<EntryEditor {...props({ saved: note("Merci"), exists: true })} />);
    fireEvent.click(screen.getByRole("button", { name: "Type de page : Note" }));
    fireEvent.click(screen.getByRole("button", { name: /^Gratitude/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Gratitude 2", hidden: true }), {
      target: { value: "Un appel" },
    });
    expect(readDraft(OWNER, ID)?.text).toEqual(
      toEntryText("gratitude", { content: "Merci", answers: ["", "Un appel", ""] }),
    );
  });
});

describe("mots-clés", () => {
  const input = () => screen.getByRole("textbox", { name: "Ajouter un mot-clé" });
  const typeKeyword = (value: string) => fireEvent.change(input(), { target: { value } });
  const onPage = () =>
    screen
      .queryAllByRole("button", { name: /^Retirer le mot-clé/ })
      .map((button) => button.getAttribute("aria-label")!.replace("Retirer le mot-clé ", ""));

  it("s'ajoutent avec Entrée ou une virgule, et s'enregistrent avec la page", async () => {
    render(<EntryEditor {...props()} />);
    typeKeyword(" #ciel  rose ");
    fireEvent.keyDown(input(), { key: "Enter" });
    typeKeyword("Lac,");
    typeKeyword("CIEL ROSE,");
    expect(onPage()).toEqual(["ciel rose", "Lac"]);
    await online();
    expect(mocks.saveEntry).toHaveBeenLastCalledWith(
      expect.objectContaining({ keywords: ["ciel rose", "Lac"] }),
    );
  });

  it("propose ceux du journal, et garde leur écriture", () => {
    render(<EntryEditor {...props()} />);
    expect(screen.queryByRole("list", { name: "Mots-clés déjà utilisés" })).toBeNull();
    fireEvent.focus(input());
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledOnce();
    typeKeyword("for");
    expect(screen.queryByRole("button", { name: "matin" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Forêt" }));
    typeKeyword("MATIN,");
    expect(onPage()).toEqual(["Forêt", "matin"]);
    expect(screen.queryByRole("list", { name: "Mots-clés déjà utilisés" })).toBeNull();
  });

  it("gardent le mot en cours quand on touche ailleurs", () => {
    render(<EntryEditor {...props()} />);
    fireEvent.focus(input());
    typeKeyword("for");
    fireEvent.blur(input(), { relatedTarget: screen.getByRole("button", { name: "Forêt" }) });
    expect(onPage()).toEqual([]);
    fireEvent.blur(input(), { relatedTarget: page() });
    expect(onPage()).toEqual(["for"]);
  });

  it("s'arrêtent à cinq, et se retirent", () => {
    render(<EntryEditor {...props()} />);
    for (const word of ["a", "b", "c", "d", "e"]) typeKeyword(`${word},`);
    expect(screen.queryByRole("textbox", { name: "Ajouter un mot-clé" })).toBeNull();
    const section = screen.getByRole("region", { name: "Mots-clés de la page" });
    expect(document.activeElement).toBe(section);
    fireEvent.click(screen.getByRole("button", { name: "Retirer le mot-clé b" }));
    expect(onPage()).toEqual(["a", "c", "d", "e"]);
    expect(input()).toBeInTheDocument();
  });
});

describe("supprimer", () => {
  const saved = note("Bonjour");
  const deleted = {
    id: ID,
    date: DATE,
    favorite: true,
    createdAt: "2026-12-24T07:15:00+00:00",
    photos: [],
    ...saved,
  };

  it("n'est proposé que sur une page enregistrée", () => {
    render(<EntryEditor {...props()} />);
    expect(screen.queryByRole("button", { name: "Supprimer la page" })).toBeNull();
  });

  it("revient à la liste, et l'annulation rend aussi la dernière phrase", async () => {
    mocks.deleteEntry.mockResolvedValue({ ok: true, data: deleted });
    const editor = render(<EntryEditor {...props({ saved, exists: true })} />);
    write("Bonjour toi");
    fireEvent.click(screen.getByRole("button", { name: "Supprimer la page" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/journal"));
    expect(readDraft(OWNER, ID)).toBeNull();
    editor.unmount();
    // Rien ne recrée la page derrière la suppression.
    expect(mocks.saveEntry).not.toHaveBeenCalled();

    render(<UndoDelete />);
    expect(screen.getByRole("status")).toHaveTextContent("Page supprimée.");
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(getLastDeleted()).toBeNull());
    expect(mocks.restoreEntry).toHaveBeenCalledWith({ ...deleted, content: "Bonjour toi" });
  });

  it("après un échec, reste sur la page et garde le texte", async () => {
    mocks.deleteEntry.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<EntryEditor {...props({ saved, exists: true })} />);
    write("Bonjour toi");
    fireEvent.click(screen.getByRole("button", { name: "Supprimer la page" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Supprimer la page" })).toBeEnabled(),
    );
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(readDraft(OWNER, ID)?.text.content).toBe("Bonjour toi");
  });
});

it("la liste annonce puis envoie les pages restées sur l'appareil", async () => {
  mocks.saveEntry.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  writeDraft(OWNER, { id: ID, date: DATE, text: note("Dans l'avion") });
  render(<UnsentPages owner={OWNER} />);
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("Une page attend sur cet appareil."),
  );
  await online();
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  expect(readDraft(OWNER, ID)).toBeNull();
});
