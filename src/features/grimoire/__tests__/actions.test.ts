import { beforeEach, describe, expect, it, vi } from "vitest";
import { drawCard, saveNote, setFavoritePage } from "../actions";
import { getDraw, getDrawnCard, getMyPages } from "../queries";

type Call = { method: string; args: unknown[] };
type Answer = { data?: unknown; error: object | null };

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  queries: [] as Call[][],
  answers: [] as Answer[],
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/features/profile/queries", () => ({
  getProfile: async () => ({ timeZone: "Pacific/Kiritimati" }),
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/lib/supabase/server", () => {
  /** Note chaque appel, et répond à chaque requête avec la réponse suivante. */
  function from(table: string) {
    const calls: Call[] = [{ method: "from", args: [table] }];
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
  /** Une fonction de la base, notée comme une requête. */
  function rpc(...args: unknown[]) {
    mocks.queries.push([{ method: "rpc", args }]);
    return Promise.resolve(mocks.answers.shift() ?? { data: null, error: null });
  }
  return { createClient: async () => ({ auth: { getClaims: mocks.claims }, from, rpc }) };
});

const USER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const PAGE = "pierres-cristaux/amethyste";
const PAGE_ID = "33333333-3333-4333-8333-333333333333";
const done = (query = 0) => mocks.queries[query]?.map(({ method }) => method);

beforeEach(() => {
  mocks.queries.length = 0;
  mocks.answers.length = 0;
  mocks.claims.mockResolvedValue({ data: { claims: { sub: USER } } });
});

describe("actions du grimoire", () => {
  it("demandent une session", async () => {
    mocks.claims.mockResolvedValue({ data: null });
    const results = [
      await setFavoritePage({ page: PAGE, favorite: true }),
      await saveNote({ owner: USER, page: PAGE, content: "x" }),
      await drawCard({}),
    ];
    for (const result of results) expect(result).toMatchObject({ ok: false, retry: "session" });
    expect(mocks.queries).toHaveLength(0);
  });

  it("refusent une fiche inconnue, une note trop longue ou d'un autre compte", async () => {
    const results = [
      await setFavoritePage({ page: "pierres-cristaux/inconnue", favorite: true }),
      await setFavoritePage({ page: "../profil", favorite: true }),
      await saveNote({ owner: USER, page: "pierres-cristaux/inconnue", content: "x" }),
      await saveNote({ owner: USER, page: PAGE, content: "a".repeat(2001) }),
      await saveNote({ owner: OTHER, page: PAGE, content: "x" }),
    ];
    for (const result of results) expect(result.ok).toBe(false);
    expect(mocks.queries).toHaveLength(0);
  });

  it("posent et retirent le marque-page de la personne connectée", async () => {
    expect(await setFavoritePage({ page: PAGE, favorite: true })).toMatchObject({ ok: true });
    expect(mocks.queries[0]?.[1]).toMatchObject({
      method: "upsert",
      args: [{ user_id: USER, page: PAGE }, { ignoreDuplicates: true }],
    });
    await setFavoritePage({ page: PAGE, favorite: false });
    expect(mocks.queries[1]?.slice(1)).toEqual([
      { method: "delete", args: [] },
      { method: "eq", args: ["user_id", USER] },
      { method: "eq", args: ["page", PAGE] },
    ]);
  });

  it("gardent le texte tel quel, et suppriment une note vidée", async () => {
    await saveNote({ owner: USER, page: PAGE, content: "Offerte\n" });
    expect(mocks.queries[0]?.[1]?.args[0]).toEqual({
      user_id: USER,
      page: PAGE,
      content: "Offerte\n",
    });
    await saveNote({ owner: USER, page: PAGE, content: " \n" });
    expect(done(1)).toEqual(["from", "delete", "eq", "eq"]);
  });

  it("expliquent la limite, et masquent toute autre erreur", async () => {
    mocks.answers.push({ error: { code: "54000" } });
    const full = await saveNote({ owner: USER, page: PAGE, content: "x" });
    expect(full).toMatchObject({ ok: false, error: expect.stringContaining("plein") });
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    mocks.answers.push({ error: { code: "XX000", message: "secret" } });
    const failed = await saveNote({ owner: USER, page: PAGE, content: "x" });
    expect(JSON.stringify(failed)).not.toContain("secret");
  });
});

it("l'accueil montre les fiches marquées et le début des notes, sans fiche disparue", async () => {
  mocks.answers.push(
    { data: [{ page: PAGE }, { page: "pierres-cristaux/disparue" }], error: null },
    { data: [{ page: "pierres-cristaux/citrine", content: "Au\nsoleil" }], error: null },
  );
  const { favorites, notes } = await getMyPages();
  expect(favorites.map(({ title }) => title)).toEqual(["Améthyste"]);
  expect(notes).toMatchObject([{ title: "Citrine", summary: "Au soleil" }]);
  for (const query of mocks.queries) {
    expect(query).toContainEqual({ method: "eq", args: ["user_id", USER] });
  }
});

describe("carte du jour", () => {
  it("se tire sans rien envoyer : ni carte, ni date, ni compte", async () => {
    expect(await drawCard({ card: "tarot/soleil", draw_date: "2030-01-01" } as never)).toEqual({
      ok: true,
      data: undefined,
    });
    expect(mocks.queries).toEqual([[{ method: "rpc", args: ["draw_tarot_card"] }]]);
  });

  it("donne sa page de journal, à son compte seulement", async () => {
    mocks.answers.push({ data: { draw_date: "2026-12-28", card: "tarot/lune" }, error: null });
    expect(await getDrawnCard(PAGE_ID)).toEqual({
      date: "2026-12-28",
      title: "La Lune",
      question: expect.stringContaining("?"),
    });
    expect(mocks.queries[0]).toContainEqual({ method: "eq", args: ["id", PAGE_ID] });
    expect(mocks.queries[0]).toContainEqual({ method: "eq", args: ["user_id", USER] });
    expect(await getDrawnCard(PAGE_ID)).toBeNull();
  });

  it("se lit à la date du fuseau du profil", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-29T12:00:00Z"), toFake: ["Date"] });
    try {
      mocks.answers.push({ data: { id: PAGE_ID, card: "tarot/lune" }, error: null });
      expect(await getDraw()).toMatchObject({ id: PAGE_ID, page: { title: "La Lune" } });
      expect(mocks.queries[0]).toContainEqual({ method: "eq", args: ["user_id", USER] });
      expect(mocks.queries[0]).toContainEqual({ method: "eq", args: ["draw_date", "2026-12-30"] });
      expect(await getDraw()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
