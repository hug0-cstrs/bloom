import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { addItems, checkItem, removeItems, saveItem } from "../actions";
import { getShopping } from "../queries";

const mocks = vi.hoisted(() => ({
  signedIn: true,
  calls: [] as unknown[][],
  answer: { data: null as unknown, error: null as object | null },
  refresh: vi.fn(),
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("@/lib/supabase/server", () => {
  const query: Record<string, unknown> = {
    then: (done: (value: unknown) => unknown) => done(mocks.answer),
    maybeSingle: async () => mocks.answer,
  };
  for (const method of ["select", "eq", "in", "order", "upsert", "update", "delete"]) {
    query[method] = (...args: unknown[]) => (mocks.calls.push([method, ...args]), query);
  }
  const claims = () => ({ data: mocks.signedIn ? { claims: { sub: "user-1" } } : null });
  return {
    createClient: async () => ({
      auth: { getClaims: async () => claims() },
      from: (table: string) => (mocks.calls.push(["from", table]), query),
    }),
  };
});

const ID = "9a0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f61";
const NOW = "2026-12-21T08:00:00.000Z";
const ITEM = { id: ID, label: "Citrons", aisle: "fruits_legumes" } as const;
const sent = (method: string) => mocks.calls.filter(([name]) => name === method);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(NOW));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  Object.assign(mocks, { signedIn: true, answer: { data: null, error: null } });
  mocks.calls.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("ajoute sans doubler, et rend un article retiré tel qu'il était", async () => {
  const before = "2026-12-01T08:00:00+00:00";
  const items = [
    { ...ITEM, label: " Citrons " },
    { ...ITEM, checkedAt: before, createdAt: before },
  ];
  expect((await addItems({ items })).ok).toBe(true);
  const row = { ...ITEM, user_id: "user-1" };
  expect(sent("upsert")).toEqual([
    [
      "upsert",
      [
        { ...row, checked_at: null, created_at: NOW },
        { ...row, checked_at: before, created_at: before },
      ],
      { onConflict: "id", ignoreDuplicates: true },
    ],
  ]);
  expect(mocks.refresh).toHaveBeenCalledOnce();
});

it("coche, décoche et modifie seulement dans le compte", async () => {
  mocks.answer.data = { id: ID };
  expect((await checkItem({ id: ID, checked: true })).ok).toBe(true);
  expect((await checkItem({ id: ID, checked: false })).ok).toBe(true);
  expect((await saveItem({ ...ITEM, aisle: "autre" })).ok).toBe(true);
  expect(sent("update")).toEqual([
    ["update", { checked_at: NOW }],
    ["update", { checked_at: null }],
    ["update", { label: "Citrons", aisle: "autre" }],
  ]);
  expect(sent("eq")).toEqual(
    [1, 2, 3].flatMap(() => [
      ["eq", "id", ID],
      ["eq", "user_id", "user-1"],
    ]),
  );
});

it("retire une longue liste par paquets, dans le compte", async () => {
  const ids = Array.from({ length: 250 }, () => crypto.randomUUID());
  expect((await removeItems({ ids })).ok).toBe(true);
  expect(sent("in").map((call) => (call[2] as string[]).length)).toEqual([100, 100, 50]);
  expect(sent("in").flatMap((call) => call[2])).toEqual(ids);
  expect(sent("eq")).toHaveLength(3);
});

it("explique un article disparu et une liste pleine", async () => {
  const gone = { ok: false, error: "Cet article n'est plus dans ta liste." };
  expect(await checkItem({ id: ID, checked: true })).toEqual(gone);
  expect(await saveItem(ITEM)).toEqual(gone);
  mocks.answer.error = { code: "54000" };
  expect(await addItems({ items: [ITEM] })).toEqual({
    ok: false,
    error: "Ta liste garde 300 articles au plus. Retires-en avant d'en ajouter.",
  });
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it.each([
  ["rayon inconnu", () => saveItem({ ...ITEM, aisle: "jardin" as "autre" })],
  ["nom vide", () => addItems({ items: [{ ...ITEM, label: "  " }] })],
  ["nom trop long", () => saveItem({ ...ITEM, label: "a".repeat(121) })],
  ["rien à ajouter", () => addItems({ items: [] })],
  ["trop d'articles", () => addItems({ items: Array.from({ length: 301 }, () => ITEM) })],
  ["date invalide", () => addItems({ items: [{ ...ITEM, createdAt: "hier" }] })],
  ["rien à retirer", () => removeItems({ ids: [] })],
])("refuse : %s", async (_, run) => {
  expect((await run()).ok).toBe(false);
  expect(mocks.calls).toEqual([]);
});

it("n'écrit rien sans session", async () => {
  mocks.signedIn = false;
  const results = await Promise.all([
    addItems({ items: [ITEM] }),
    saveItem(ITEM),
    checkItem({ id: ID, checked: true }),
    removeItems({ ids: [ID] }),
  ]);
  expect(results.every(({ ok }) => !ok)).toBe(true);
  expect(mocks.calls).toEqual([]);
});

it("lit la liste du compte", async () => {
  mocks.answer.data = [
    { id: ID, label: "Citrons", aisle: "rayon-retiré", checked_at: null, created_at: NOW },
  ];
  expect(await getShopping()).toEqual([
    { id: ID, label: "Citrons", aisle: "autre", checkedAt: null, createdAt: NOW },
  ]);
  expect(sent("eq")).toEqual([["eq", "user_id", "user-1"]]);
});
