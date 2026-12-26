import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { deleteChore, saveChore, setChoreDone } from "../actions";
import { getChores } from "../queries";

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
  for (const method of ["select", "eq", "order", "upsert", "update", "delete"]) {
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
const CHORE = { id: ID, title: "Laver les vitres", every: "trimestre" } as const;
const sent = (method: string) => mocks.calls.filter(([name]) => name === method);
const OWN = [
  ["eq", "id", ID],
  ["eq", "user_id", "user-1"],
];

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  Object.assign(mocks, { signedIn: true, answer: { data: null, error: null } });
  mocks.calls.length = 0;
});
afterEach(() => vi.clearAllMocks());

it("modifie sans effacer la dernière fois, et rend une tâche supprimée telle qu'elle était", async () => {
  expect((await saveChore({ ...CHORE, title: " Laver les vitres " })).ok).toBe(true);
  const createdAt = "2026-12-01T08:00:00+00:00";
  expect((await saveChore({ ...CHORE, lastDoneOn: "2026-12-02", createdAt })).ok).toBe(true);
  const row = { ...CHORE, user_id: "user-1" };
  const [first, second] = sent("upsert").map((call) => call[1] as object);
  // Une clé présente, même vide, effacerait la date.
  expect(first).toStrictEqual(row);
  expect(second).toStrictEqual({ ...row, last_done_on: "2026-12-02", created_at: createdAt });
  expect(mocks.refresh).toHaveBeenCalledTimes(2);
});

it("coche, décoche et supprime seulement dans le compte", async () => {
  mocks.answer.data = { id: ID };
  expect((await setChoreDone({ id: ID, doneOn: "2026-12-26" })).ok).toBe(true);
  expect((await setChoreDone({ id: ID, doneOn: null })).ok).toBe(true);
  expect((await deleteChore({ id: ID })).ok).toBe(true);
  expect(sent("update")).toEqual([
    ["update", { last_done_on: "2026-12-26" }],
    ["update", { last_done_on: null }],
  ]);
  expect(sent("delete")).toHaveLength(1);
  expect(sent("eq")).toEqual([...OWN, ...OWN, ...OWN]);
});

it("explique une tâche disparue et une liste pleine", async () => {
  expect(await setChoreDone({ id: ID, doneOn: null })).toEqual({
    ok: false,
    error: "Cette tâche n'existe plus.",
  });
  mocks.answer.error = { code: "54000" };
  expect(await saveChore(CHORE)).toEqual({
    ok: false,
    error: "Tu as déjà 100 tâches. Supprimes-en une pour en ajouter une autre.",
  });
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it.each([
  ["fréquence inconnue", () => saveChore({ ...CHORE, every: "jour" as "mois" })],
  ["nom vide", () => saveChore({ ...CHORE, title: "  " })],
  ["nom trop long", () => saveChore({ ...CHORE, title: "a".repeat(81) })],
  ["date invalide", () => setChoreDone({ id: ID, doneOn: "2026-02-30" })],
  ["identifiant invalide", () => deleteChore({ id: "1" })],
])("refuse : %s", async (_, run) => {
  expect((await run()).ok).toBe(false);
  expect(mocks.calls).toEqual([]);
});

it("n'écrit rien sans session", async () => {
  mocks.signedIn = false;
  const results = await Promise.all([
    saveChore(CHORE),
    setChoreDone({ id: ID, doneOn: null }),
    deleteChore({ id: ID }),
  ]);
  expect(results.every(({ ok }) => !ok)).toBe(true);
  expect(mocks.calls).toEqual([]);
});

it("lit les tâches du compte", async () => {
  mocks.answer.data = [{ ...CHORE, last_done_on: "2026-12-02", created_at: "x" }];
  expect(await getChores()).toEqual([{ ...CHORE, lastDoneOn: "2026-12-02", createdAt: "x" }]);
  expect(sent("eq")).toEqual([["eq", "user_id", "user-1"]]);
});
