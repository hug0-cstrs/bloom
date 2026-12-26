// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import {
  deleteInspiration,
  restoreInspiration,
  saveQuote,
  setInspirationFavorite,
  setInspirationUniverses,
} from "../actions";
import { FULL } from "../images";
import { getInspirations } from "../queries";

type Call = [method: string, ...args: unknown[]];

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  refresh: vi.fn(),
  calls: [] as [string, ...unknown[]][],
  answer: { data: null, error: null } as { data: unknown; error: object | null },
  /** Réponses des premiers appels, avant `answer`. */
  first: [] as { data: unknown; error: object | null }[],
}));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
const client = vi.hoisted(() => {
  /** Note chaque appel et rend la réponse prévue. */
  const query: object = new Proxy(
    {},
    {
      get: (_, method: string) =>
        method === "then"
          ? (resolve: (value: unknown) => void) => resolve(mocks.first.shift() ?? mocks.answer)
          : (...args: unknown[]) => (mocks.calls.push([method, ...args]), query),
    },
  );
  return { from: (table: string) => (mocks.calls.push(["from", table]), query) };
});
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims: mocks.claims }, from: client.from }),
}));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ supabase: client, userId: "user-1" }),
}));

const ID = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const OTHER = "6b1d9c40-2f3e-4a5b-9c8d-7e6f5a4b3c2d";
const COMMON = { id: ID, createdAt: "2026-12-26T07:15:00+00:00", favorite: true };
const IMAGE = { ...COMMON, kind: "image" as const, width: 1200, height: 1600, universes: [] };
const QUOTE = {
  ...COMMON,
  kind: "quote" as const,
  quote: "Fleuris là où tu es plantée.",
  author: "",
  universes: [OTHER],
};
const LINK = { universe_id: OTHER, inspiration_id: ID, user_id: "user-1" };
const ONCE = { onConflict: "universe_id,inspiration_id", ignoreDuplicates: true };
const has = (...call: Call) => expect(mocks.calls).toContainEqual(call);

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.answer = { data: null, error: null };
  mocks.first.length = 0;
  mocks.refresh.mockReset();
  mocks.claims.mockReset().mockResolvedValue({ data: { claims: { sub: "user-1" } } });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it("lit les inspirations du compte, leurs univers et les noms de ceux-ci", async () => {
  const row = { id: ID, is_favorite: true, created_at: COMMON.createdAt };
  const none = { width: null, height: null, quote: null, author: null };
  mocks.first.push({
    data: [
      { ...none, ...row, width: 1200, height: 1600, universe_items: [] },
      { ...none, ...row, quote: QUOTE.quote, universe_items: [{ universe_id: OTHER }] },
    ],
    error: null,
  });
  mocks.answer.data = [{ id: OTHER, name: "Magie" }];
  expect(await getInspirations()).toEqual({
    inspirations: [IMAGE, QUOTE],
    universes: [{ id: OTHER, name: "Magie" }],
  });
  expect(mocks.calls.filter(([method]) => method === "eq")).toEqual(
    Array(2).fill(["eq", "user_id", "user-1"]),
  );
});

it("ne supprime qu'une inspiration du compte", async () => {
  expect((await deleteInspiration({ id: ID })).ok).toBe(true);
  expect(mocks.calls).toEqual([
    ["from", "inspirations"],
    ["delete"],
    ["eq", "id", ID],
    ["eq", "user_id", "user-1"],
  ]);
  expect(mocks.refresh).toHaveBeenCalledOnce();
});

it("remet une image telle quelle, au nom du compte connecté", async () => {
  expect((await restoreInspiration(IMAGE)).ok).toBe(true);
  has("insert", {
    id: ID,
    width: 1200,
    height: 1600,
    is_favorite: true,
    created_at: COMMON.createdAt,
    user_id: "user-1",
  });
  expect(mocks.calls).not.toContainEqual(["from", "universe_items"]);
  mocks.answer.error = { code: "54000" };
  expect(await restoreInspiration(IMAGE)).toEqual({ ok: false, error: FULL });
});

it("remet une citation dans les univers qui existent encore", async () => {
  mocks.answer.data = [{ id: OTHER }];
  expect((await restoreInspiration({ ...QUOTE, universes: [OTHER, ID] })).ok).toBe(true);
  expect(mocks.calls.find(([method]) => method === "insert")?.[1]).toMatchObject({
    quote: QUOTE.quote,
    author: null,
    user_id: "user-1",
  });
  has("in", "id", [OTHER, ID]);
  has("upsert", [LINK], ONCE);
});

it("change le favori d'une inspiration du compte", async () => {
  expect((await setInspirationFavorite({ id: ID, favorite: true })).ok).toBe(true);
  expect(mocks.calls).toEqual([
    ["from", "inspirations"],
    ["update", { is_favorite: true }],
    ["eq", "id", ID],
    ["eq", "user_id", "user-1"],
  ]);
});

it("crée la citation, sans doubler ses guillemets", async () => {
  expect((await saveQuote({ id: ID, quote: " « Respire. » ", author: " " })).ok).toBe(true);
  has("insert", { id: ID, quote: "Respire.", author: null, user_id: "user-1" });
  mocks.answer.error = null;
  expect((await saveQuote({ id: ID, quote: '"Oui" et "non"', author: "A" })).ok).toBe(true);
  has("insert", { id: ID, quote: '"Oui" et "non"', author: "A", user_id: "user-1" });
});

it("modifie la citation sans la recréer, même quand le mur est complet", async () => {
  mocks.answer.data = { id: ID };
  expect((await saveQuote({ id: ID, quote: "Respire.", author: "Moi" })).ok).toBe(true);
  has("update", { quote: "Respire.", author: "Moi" });
  has("eq", "user_id", "user-1");
  has("not", "quote", "is", null);
  expect(mocks.calls.some(([method]) => method === "insert")).toBe(false);
});

it("range dans les univers choisis avant de quitter les autres", async () => {
  expect((await setInspirationUniverses({ id: ID, universes: [OTHER] })).ok).toBe(true);
  expect(mocks.calls).toEqual([
    ["from", "universe_items"],
    ["upsert", [LINK], ONCE],
    ["from", "universe_items"],
    ["delete"],
    ["eq", "inspiration_id", ID],
    ["eq", "user_id", "user-1"],
    ["not", "universe_id", "in", `(${OTHER})`],
  ]);
  mocks.calls.length = 0;
  expect((await setInspirationUniverses({ id: ID, universes: [] })).ok).toBe(true);
  expect(mocks.calls.map(([method]) => method)).toEqual(["from", "delete", "eq", "eq"]);

  mocks.answer.error = { code: "23503" };
  expect(await setInspirationUniverses({ id: ID, universes: [OTHER] })).toEqual({
    ok: false,
    error: "Cet univers ou cette inspiration n'existe plus.",
  });
});

it("n'écrit rien sans session ni avec des valeurs invalides", async () => {
  const invalid = [
    deleteInspiration({ id: "ciel" }),
    restoreInspiration({ ...IMAGE, width: 0 }),
    restoreInspiration({ ...QUOTE, quote: "a".repeat(281) }),
    saveQuote({ id: ID, quote: "  ", author: "" }),
    saveQuote({ id: ID, quote: "«   »", author: "" }),
    saveQuote({ id: ID, quote: `«${" ".repeat(500_000)}`, author: "" }),
    saveQuote({ id: ID, quote: "Oui", author: "a".repeat(81) }),
    setInspirationUniverses({ id: ID, universes: ["ciel"] }),
    setInspirationUniverses({ id: ID, universes: Array(21).fill(OTHER) }),
  ];
  expect((await Promise.all(invalid)).some(({ ok }) => ok)).toBe(false);
  mocks.claims.mockResolvedValue({ data: null });
  const signedOut = [
    deleteInspiration({ id: ID }),
    restoreInspiration(IMAGE),
    setInspirationFavorite({ id: ID, favorite: true }),
    saveQuote({ id: ID, quote: "Oui", author: "" }),
    setInspirationUniverses({ id: ID, universes: [OTHER] }),
  ];
  expect((await Promise.all(signedOut)).some(({ ok }) => ok)).toBe(false);
  expect(mocks.calls).toEqual([]);
});
