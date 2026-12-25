import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteEntry,
  deletePhoto,
  keywordEntries,
  restoreEntry,
  restorePhoto,
  saveEntry,
  searchEntries,
  setFavorite,
} from "../actions";

type Call = { method: string; args: unknown[] };
type Answer = { data?: unknown; error: object | null };

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  requireOpenJournal: vi.fn(),
  findEntries: vi.fn(),
  findByKeyword: vi.fn(),
  queries: [] as Call[][],
  answers: [] as Answer[],
}));
vi.mock("../queries", () => ({
  findEntries: mocks.findEntries,
  findByKeyword: mocks.findByKeyword,
}));
vi.mock("../lock", () => ({ requireOpenJournal: mocks.requireOpenJournal }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/supabase/server", () => {
  /** Note chaque appel, et répond à chaque requête avec la réponse suivante. */
  function from() {
    const calls: Call[] = [];
    mocks.queries.push(calls);
    const query: object = new Proxy(
      {},
      {
        get: (_, method: string) => {
          if (method === "then") {
            const answer = mocks.answers.shift() ?? { data: null, error: null };
            return (resolve: (value: Answer) => void) => resolve(answer);
          }
          return (...args: unknown[]) => (calls.push({ method, args }), query);
        },
      },
    );
    return query;
  }
  return { createClient: async () => ({ auth: { getClaims: mocks.claims }, from }) };
});

const USER = "11111111-1111-4111-8111-111111111111";
const ID = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const PHOTO = "9a0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f61";
const DATE = "2026-12-24T07:15:00.123456+00:00";
const ENTRY = {
  owner: USER,
  id: ID,
  date: "2026-12-24",
  type: "gratitude" as const,
  title: "Merci",
  content: "",
  answers: ["Le thé", "", ""],
  keywords: ["matin"],
};
const VALUES = {
  entry_type: "gratitude",
  title: "Merci",
  content: "",
  answers: ["Le thé", "", ""],
  keywords: ["matin"],
};
const FOUND = { data: { id: ID }, error: null };
const NOT_FOUND = { data: null, error: null };

const argsOf = (method: string) =>
  mocks.queries.flat().flatMap((call) => (call.method === method ? [call.args] : []));

beforeEach(() => {
  mocks.queries.length = 0;
  mocks.answers.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims.mockResolvedValue({ data: { claims: { sub: USER } } });
});

describe("saveEntry", () => {
  it("crée la page à son premier enregistrement", async () => {
    mocks.answers.push(NOT_FOUND, { error: null });
    expect((await saveEntry(ENTRY)).ok).toBe(true);
    expect(argsOf("insert")).toEqual([
      [{ ...VALUES, id: ID, entry_date: "2026-12-24", user_id: USER }],
    ]);
  });

  it("met à jour une page existante sans toucher à sa journée", async () => {
    mocks.answers.push(FOUND);
    expect((await saveEntry(ENTRY)).ok).toBe(true);
    expect(argsOf("update")).toEqual([[VALUES]]);
    expect(argsOf("eq")).toEqual([
      ["id", ID],
      ["user_id", USER],
    ]);
    expect(argsOf("insert")).toEqual([]);
  });

  it("reprend une page créée entre-temps par le même envoi", async () => {
    mocks.answers.push(NOT_FOUND, { error: { code: "23505" } }, FOUND);
    expect((await saveEntry(ENTRY)).ok).toBe(true);
  });

  it("échoue si l'identifiant appartient à un autre compte", async () => {
    mocks.answers.push(NOT_FOUND, { error: { code: "23505" } }, NOT_FOUND);
    expect((await saveEntry(ENTRY)).ok).toBe(false);
  });

  it("refuse le brouillon d'un autre compte", async () => {
    const result = await saveEntry({ ...ENTRY, owner: "22222222-2222-4222-8222-222222222222" });
    expect(result).toEqual({ ok: false, error: "Cette page a été écrite avec un autre compte." });
    expect(mocks.queries).toEqual([]);
  });

  it("explique la limite de pages", async () => {
    mocks.answers.push(NOT_FOUND, { error: { code: "54000" } });
    expect(await saveEntry(ENTRY)).toMatchObject({
      ok: false,
      error: expect.stringContaining("10 000 pages"),
    });
  });

  it("garde une page sans titre", async () => {
    mocks.answers.push(FOUND);
    await saveEntry({ ...ENTRY, title: "" });
    expect(argsOf("update")).toEqual([[{ ...VALUES, title: null }]]);
  });

  it("retire le caractère nul, que Postgres refuse", async () => {
    mocks.answers.push(FOUND);
    await saveEntry({ ...ENTRY, content: "a\0b" });
    expect(argsOf("update")).toEqual([[{ ...VALUES, content: "ab" }]]);
  });

  it.each([
    ["un type inconnu", { type: "tirage" as never }],
    ["un titre trop long", { title: "x".repeat(201) }],
    ["un texte trop long", { content: "x".repeat(50_001) }],
    ["une réponse trop longue", { answers: ["x".repeat(501)] }],
    ["quatre réponses", { answers: ["a", "b", "c", "d"] }],
    ["des réponses hors gratitude", { type: "note" as const }],
    ["six mots-clés", { keywords: ["a", "b", "c", "d", "e", "f"] }],
    ["un mot-clé trop long", { keywords: ["x".repeat(31)] }],
    ["un mot-clé vide", { keywords: [" "] }],
    ["un identifiant invalide", { id: "1" }],
  ])("refuse %s", async (_, change) => {
    expect((await saveEntry({ ...ENTRY, ...change })).ok).toBe(false);
    expect(mocks.queries).toEqual([]);
  });

  it("refuse sans session", async () => {
    mocks.claims.mockResolvedValue({ data: null });
    expect((await saveEntry(ENTRY)).ok).toBe(false);
    expect(mocks.queries).toEqual([]);
  });
});

describe("favori, suppression, annulation", () => {
  it("ne change que le favori de sa propre page", async () => {
    mocks.answers.push(FOUND);
    expect((await setFavorite({ id: ID, favorite: true })).ok).toBe(true);
    expect(argsOf("update")).toEqual([[{ is_favorite: true }]]);
    expect(argsOf("eq")).toContainEqual(["user_id", USER]);
  });

  it("dit qu'une page n'existe plus", async () => {
    const gone = { ok: false, error: "Cette page n'existe plus." };
    mocks.answers.push(NOT_FOUND);
    expect(await setFavorite({ id: ID, favorite: true })).toEqual(gone);
    mocks.answers.push({ data: [], error: null }, NOT_FOUND);
    expect(await deleteEntry({ id: ID })).toEqual(gone);
  });

  it("rend la page supprimée avec ses photos, puis la remet telle quelle", async () => {
    const row = {
      id: ID,
      ...VALUES,
      entry_date: "2026-12-24",
      is_favorite: true,
      created_at: "2026-12-24T07:15:00.123456+00:00",
    };
    const photo = { id: PHOTO, width: 1600, height: 1200, created_at: row.created_at };
    mocks.answers.push({ data: [photo], error: null }, { data: row, error: null });
    const deleted = await deleteEntry({ id: ID });
    if (!deleted.ok) throw new Error("suppression refusée");
    expect((await restoreEntry(deleted.data)).ok).toBe(true);
    expect(argsOf("insert")).toEqual([
      [{ ...row, user_id: USER }],
      [{ ...photo, entry_id: ID, user_id: USER }],
    ]);
  });
});

describe("photos", () => {
  const PHOTO_VALUES = { id: PHOTO, entry: ID, width: 1600, height: 1200, createdAt: DATE };

  it("ne retire qu'une photo de son propre compte", async () => {
    expect((await deletePhoto({ id: PHOTO })).ok).toBe(true);
    expect(argsOf("eq")).toEqual([
      ["id", PHOTO],
      ["user_id", USER],
    ]);
  });

  it("remet une photo retirée, même deux fois", async () => {
    mocks.answers.push({ error: null }, { error: { code: "23505" } });
    expect((await restorePhoto(PHOTO_VALUES)).ok).toBe(true);
    expect((await restorePhoto(PHOTO_VALUES)).ok).toBe(true);
    expect(argsOf("insert")[0]).toEqual([
      { id: PHOTO, entry_id: ID, width: 1600, height: 1200, created_at: DATE, user_id: USER },
    ]);
  });

  it("dit que la page a disparu", async () => {
    mocks.answers.push({ error: { code: "23503" } });
    expect(await restorePhoto(PHOTO_VALUES)).toEqual({
      ok: false,
      error: "Cette page n'existe plus.",
    });
  });

  it("refuse sans session", async () => {
    mocks.claims.mockResolvedValue({ data: null });
    expect((await deletePhoto({ id: PHOTO })).ok).toBe(false);
    expect((await restorePhoto(PHOTO_VALUES)).ok).toBe(false);
    expect(mocks.queries).toEqual([]);
  });
});

describe("searchEntries", () => {
  it("cherche les mots, sans caractère nul", async () => {
    mocks.findEntries.mockResolvedValue({ entries: [], more: false });
    expect((await searchEntries({ query: "forêt\0" })).ok).toBe(true);
    expect(mocks.findEntries).toHaveBeenCalledExactlyOnceWith("forêt");
  });

  it("refuse une recherche trop longue ou sans session", async () => {
    mocks.findEntries.mockClear();
    expect((await searchEntries({ query: "x".repeat(101) })).ok).toBe(false);
    mocks.claims.mockResolvedValue({ data: null });
    expect((await searchEntries({ query: "forêt" })).ok).toBe(false);
    expect(mocks.findEntries).not.toHaveBeenCalled();
  });

  it("ne note jamais les mots cherchés en cas d'erreur", async () => {
    mocks.findEntries.mockRejectedValue(new Error("échec sur forêt"));
    expect((await searchEntries({ query: "forêt" })).ok).toBe(false);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("forêt");
  });
});

describe("keywordEntries", () => {
  it("rend les pages d'un mot-clé", async () => {
    mocks.findByKeyword.mockResolvedValue({ entries: [], more: false });
    expect((await keywordEntries({ keyword: "forêt" })).ok).toBe(true);
    expect(mocks.findByKeyword).toHaveBeenCalledExactlyOnceWith("forêt");
  });

  it("refuse un mot-clé vide ou trop long, et refuse sans session", async () => {
    mocks.findByKeyword.mockClear();
    expect((await keywordEntries({ keyword: " " })).ok).toBe(false);
    expect((await keywordEntries({ keyword: "x".repeat(31) })).ok).toBe(false);
    mocks.claims.mockResolvedValue({ data: null });
    expect((await keywordEntries({ keyword: "forêt" })).ok).toBe(false);
    expect(mocks.findByKeyword).not.toHaveBeenCalled();
  });
});

describe("journal fermé", () => {
  const CLOSED = "Ton journal est fermé. Ouvre-le pour continuer.";

  it("ne laisse rien sortir ni disparaître", async () => {
    const { ActionError } = await import("@/lib/actions");
    mocks.queries.length = 0;
    mocks.claims.mockResolvedValue({ data: { claims: { sub: USER } } });
    mocks.requireOpenJournal.mockRejectedValue(new ActionError(CLOSED));
    const refused = { ok: false, error: CLOSED };
    expect(await deleteEntry({ id: ID })).toEqual(refused);
    expect(await deletePhoto({ id: PHOTO })).toEqual(refused);
    expect(await setFavorite({ id: ID, favorite: true })).toEqual(refused);
    expect(mocks.queries).toEqual([]);
  });

  it("enregistre quand même une phrase en cours", async () => {
    mocks.answers = [FOUND];
    expect((await saveEntry(ENTRY)).ok).toBe(true);
    mocks.requireOpenJournal.mockReset();
  });
});
