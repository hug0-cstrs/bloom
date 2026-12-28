import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearLocalData } from "@/features/auth/local-data";
import { createAutosaver, RETRY_DELAY, SAVE_DELAY, type SaveStatus } from "@/lib/autosaver";
import { entryDateLabel } from "../date-label";
import { listDrafts, readDraft, settleDraft, writeDraft } from "../drafts";
import { toEntryType } from "../entry-types";
import {
  changeType,
  excerptOf,
  isBlank,
  MAX_CONTENT,
  newEntryPath,
  sameText,
  toEntryText,
} from "../logic";
import { fold } from "@/lib/fold";
import { addKeywords, suggestKeywords } from "../keywords";
import { createEntrySession } from "../session";

const { saveEntry } = vi.hoisted(() => ({ saveEntry: vi.fn() }));
vi.mock("../actions", () => ({ saveEntry }));

const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const ID = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const DATE = "2026-12-24";
const note = (content: string) => toEntryText("note", { content });

beforeEach(() => {
  localStorage.clear();
  saveEntry.mockReset().mockResolvedValue({ ok: true, data: undefined });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("texte d'une page", () => {
  it("donne trois réponses à la gratitude, aucune aux autres types", () => {
    expect(toEntryText("gratitude", { answers: ["thé"] }).answers).toEqual(["thé", "", ""]);
    expect(toEntryText("note", { content: "x", answers: ["thé"] }).answers).toEqual([]);
  });

  it("garde tout en changeant de type", () => {
    const gratitude = toEntryText("gratitude", {
      keywords: ["matin"],
      title: "Mercredi",
      content: "Et la suite",
      answers: ["Le thé", " ", "Un appel"],
    });
    expect(changeType(gratitude, "note")).toEqual(
      toEntryText("note", {
        title: "Mercredi",
        content: "Le thé\nUn appel\nEt la suite",
        keywords: ["matin"],
      }),
    );
    expect(changeType(note("Bonjour"), "gratitude")).toEqual(
      toEntryText("gratitude", { content: "Bonjour" }),
    );
  });

  it("refuse un changement de type qui couperait le texte", () => {
    const full = toEntryText("gratitude", {
      content: "x".repeat(MAX_CONTENT),
      answers: ["Le thé"],
    });
    expect(changeType(full, "note")).toBeNull();
  });

  it("reconnaît une page blanche et deux textes identiques", () => {
    expect(isBlank(toEntryText("gratitude", { title: " ", content: " \n", answers: [" "] }))).toBe(
      true,
    );
    expect(isBlank(toEntryText("note", { title: "Un titre seul" }))).toBe(false);
    expect(isBlank(toEntryText("note", { keywords: ["matin"] }))).toBe(false);
    expect(sameText(note("a"), { ...note("a"), keywords: ["matin"] })).toBe(false);
    expect(sameText(note("a"), { ...note("a"), title: "b" })).toBe(false);
    expect(isBlank(toEntryText("gratitude", { answers: ["", "x"] }))).toBe(false);
    expect(
      sameText(
        toEntryText("gratitude", { answers: ["a", "b"] }),
        toEntryText("gratitude", { answers: ["ab"] }),
      ),
    ).toBe(false);
  });

  it("coupe l'extrait et retire les lignes vides", () => {
    expect(excerptOf(note("Un\n\n  deux ")).text).toBe("Un deux");
    expect(excerptOf(note("a".repeat(500))).text).toHaveLength(241);
  });

  it("ouvre une adresse différente à chaque page", () => {
    expect(newEntryPath("reve")).toMatch(/^\/journal\/[0-9a-f-]{36}\?type=reve$/);
    expect(newEntryPath("note")).not.toBe(newEntryPath("note"));
  });

  it("traite un type inconnu comme une note", () => {
    expect(toEntryType("tirage")).toBe("note");
    expect(toEntryType(["reve"])).toBe("note");
  });
});

describe("mots-clés", () => {
  it("compare sans accents ni majuscules, comme la base", () => {
    expect(fold("ÉTÉ")).toBe("ete");
    expect(fold("Œuvre")).toBe("oeuvre");
  });

  it("nettoie, sépare aux virgules, sans doublon ni dépassement", () => {
    expect(addKeywords([], " , #  thé   vert ,, été", [])).toEqual(["thé vert", "été"]);
    expect(addKeywords(["Été"], "ete, lac", ["Lac"])).toEqual(["Été", "Lac"]);
    expect(addKeywords(["a", "b", "c", "d"], "e,f", [])).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("propose six mots-clés au plus, sans ceux de la page", () => {
    const known = ["forêt", "Matin", "a", "b", "c", "d", "e"];
    expect(suggestKeywords(["Forêt"], "", known)).toEqual(["Matin", "a", "b", "c", "d", "e"]);
    expect(suggestKeywords([], "TIN", known)).toEqual(["Matin"]);
  });
});

describe("date d'une page", () => {
  const label = (date: string, createdAt: string) =>
    entryDateLabel({ date, createdAt }, DATE, "Europe/Paris").replaceAll("\u00A0", " ");

  it.each([
    [DATE, "2026-12-24T07:15:00Z", "Aujourd'hui · 8 h 15"],
    ["2026-12-23", "2026-12-23T22:40:00Z", "Hier · 23 h 40"],
    // Écrite hier hors connexion, envoyée aujourd'hui.
    ["2026-12-23", "2026-12-24T07:15:00Z", "Hier"],
    ["2026-04-12", "2026-04-12T10:00:00Z", "Dimanche 12 avril"],
    ["2025-03-03", "2025-03-03T10:00:00Z", "Lundi 3 mars 2025"],
  ])("%s", (date, createdAt, expected) => {
    expect(label(date, createdAt)).toBe(expected);
  });
});

describe("brouillons", () => {
  const draft = {
    id: ID,
    date: DATE,
    text: toEntryText("gratitude", {
      title: "Merci",
      answers: ["Le thé"],
      keywords: ["matin"],
    }),
  };

  it("restent séparés par compte", () => {
    writeDraft(OWNER, draft);
    expect(listDrafts(OWNER)).toEqual([draft]);
    expect(listDrafts(OTHER)).toEqual([]);
    expect(readDraft(OTHER, ID)).toBeNull();
  });

  it("partent à la déconnexion", async () => {
    writeDraft(OWNER, draft);
    await clearLocalData();
    expect(listDrafts(OWNER)).toEqual([]);
  });

  it("ne s'effacent pas si la page a changé pendant l'envoi", () => {
    writeDraft(OWNER, { ...draft, text: note("plus récent") });
    settleDraft(OWNER, draft);
    expect(readDraft(OWNER, ID)?.text.content).toBe("plus récent");
    settleDraft(OWNER, { ...draft, text: note("plus récent") });
    expect(readDraft(OWNER, ID)).toBeNull();
  });

  it("se relisent quand ils datent d'avant les titres", () => {
    localStorage.setItem(
      `bloom:journal:${OWNER}:${ID}`,
      JSON.stringify({ date: DATE, type: "note", content: "Bonjour", answers: [] }),
    );
    expect(readDraft(OWNER, ID)?.text).toEqual(note("Bonjour"));
  });

  it("ignorent un contenu abîmé et un stockage interdit", () => {
    localStorage.setItem(`bloom:journal:${OWNER}:${ID}`, "{oups");
    expect(listDrafts(OWNER)).toEqual([]);
    const denied = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(() => writeDraft(OWNER, draft)).not.toThrow();
    denied.mockRestore();
  });
});

describe("enregistrement automatique", () => {
  type Save = (value: string) => Promise<boolean>;

  function setup(save = vi.fn<Save>(async () => true), initial: string | null = null) {
    vi.useFakeTimers();
    const statuses: SaveStatus[] = [];
    return { save, statuses, saver: createAutosaver(save, (s) => statuses.push(s), initial) };
  }

  it("attend une pause et n'envoie que la dernière version", async () => {
    const { save, saver, statuses } = setup();
    saver.change("a");
    await vi.advanceTimersByTimeAsync(SAVE_DELAY - 1);
    saver.change("ab");
    await vi.advanceTimersByTimeAsync(SAVE_DELAY - 1);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(save.mock.calls).toEqual([["ab"]]);
    expect(statuses.at(-1)).toBe("saved");
  });

  it("n'a jamais deux envois en même temps", async () => {
    let finish: (ok: boolean) => void = () => undefined;
    const save = vi.fn<Save>(() => new Promise((resolve) => (finish = resolve)));
    const { saver, statuses } = setup(save);
    saver.change("a");
    await vi.advanceTimersByTimeAsync(SAVE_DELAY);
    saver.change("ab");
    await vi.advanceTimersByTimeAsync(SAVE_DELAY);
    expect(save).toHaveBeenCalledTimes(1);
    finish(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(save.mock.calls).toEqual([["a"], ["ab"]]);
    expect(statuses).not.toContain("saved");
    finish(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(statuses.at(-1)).toBe("saved");
  });

  it("réessaie après un échec, avec le texte écrit entre-temps", async () => {
    const save = vi.fn<Save>(async () => true).mockRejectedValueOnce(new Error("réseau"));
    const { saver, statuses } = setup(save);
    saver.change("a");
    await vi.advanceTimersByTimeAsync(SAVE_DELAY);
    expect(statuses.at(-1)).toBe("waiting");
    await vi.advanceTimersByTimeAsync(RETRY_DELAY);
    expect(save.mock.calls).toEqual([["a"], ["a"]]);
    expect(statuses.at(-1)).toBe("saved");
  });

  it("ne réessaie plus une fois l'écran fermé, puis reprend à son retour", async () => {
    const save = vi.fn<Save>(async () => false);
    const { saver } = setup(save);
    saver.change("a");
    await saver.stop();
    await vi.advanceTimersByTimeAsync(RETRY_DELAY * 3);
    expect(save).toHaveBeenCalledTimes(1);
    save.mockResolvedValue(true);
    saver.resume();
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("envoie à l'ouverture le texte retrouvé sur l'appareil", async () => {
    const { save, saver } = setup(undefined, "brouillon");
    saver.resume();
    await vi.advanceTimersByTimeAsync(0);
    expect(save.mock.calls).toEqual([["brouillon"]]);
  });

  it("n'envoie plus rien après une annulation, même si l'envoi en cours échoue", async () => {
    let finish: (ok: boolean) => void = () => undefined;
    const save = vi.fn<Save>(() => new Promise((resolve) => (finish = resolve)));
    const { saver } = setup(save);
    saver.change("a");
    await vi.advanceTimersByTimeAsync(SAVE_DELAY);
    const cancelled = saver.cancel();
    finish(false);
    await cancelled;
    await vi.advanceTimersByTimeAsync(RETRY_DELAY * 2);
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe("page ouverte", () => {
  function open(exists = false) {
    const onSaved = vi.fn();
    const onError = vi.fn();
    const session = createEntrySession({
      owner: OWNER,
      id: ID,
      date: DATE,
      exists,
      initial: note(""),
      draft: null,
      onStatus: () => undefined,
      onSaved,
      onError,
    });
    return { session, onSaved, onError };
  }

  it("garde le texte sur l'appareil jusqu'à l'enregistrement", async () => {
    const { session, onSaved } = open();
    session.change(note("Bonjour"));
    expect(readDraft(OWNER, ID)?.text).toEqual(note("Bonjour"));
    await session.flush();
    expect(saveEntry).toHaveBeenCalledExactlyOnceWith({
      owner: OWNER,
      id: ID,
      date: DATE,
      ...note("Bonjour"),
    });
    expect(readDraft(OWNER, ID)).toBeNull();
    expect(onSaved).toHaveBeenCalledWith(note("Bonjour"));
  });

  it("ne crée jamais une page restée blanche", async () => {
    const { session } = open();
    session.change(note("B"));
    session.change(note(""));
    await session.flush();
    expect(saveEntry).not.toHaveBeenCalled();
    expect(listDrafts(OWNER)).toEqual([]);
  });

  it("crée une page blanche pour sa première photo, une seule fois", async () => {
    const { session } = open();
    expect(await session.create()).toBe(true);
    expect(await session.create()).toBe(true);
    expect(saveEntry).toHaveBeenCalledOnce();
    expect(saveEntry).toHaveBeenCalledWith(expect.objectContaining(note("")));
  });

  it("crée la page avec le texte pas encore envoyé", async () => {
    const { session } = open();
    session.change(note("Bonjour"));
    expect(await session.create()).toBe(true);
    expect(saveEntry).toHaveBeenCalledExactlyOnceWith(expect.objectContaining(note("Bonjour")));
  });

  it("dit que la page n'a pas pu être créée", async () => {
    saveEntry.mockRejectedValue(new TypeError("Failed to fetch"));
    const { session } = open();
    expect(await session.create()).toBe(false);
    await session.cancel();
  });

  it("enregistre une page existante que l'on vide", async () => {
    const { session } = open(true);
    session.change(note(""));
    await session.flush();
    expect(saveEntry).toHaveBeenCalledOnce();
  });

  it("sans connexion, garde le brouillon et ne montre aucun message technique", async () => {
    saveEntry.mockRejectedValue(new TypeError("Failed to fetch"));
    const { session, onError } = open();
    session.change(note("Bonjour"));
    await session.stop();
    expect(readDraft(OWNER, ID)?.text).toEqual(note("Bonjour"));
    expect(onError).toHaveBeenLastCalledWith(null);
  });

  it("transmet le message d'un refus du serveur", async () => {
    saveEntry.mockResolvedValue({ ok: false, error: "Ton journal est plein." });
    const { session, onError } = open();
    session.change(note("Bonjour"));
    await session.stop();
    expect(onError).toHaveBeenLastCalledWith("Ton journal est plein.");
    expect(readDraft(OWNER, ID)).not.toBeNull();
  });
});
