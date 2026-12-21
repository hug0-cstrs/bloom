import { beforeEach, describe, expect, it, vi } from "vitest";
import { archiveHabit, deleteHabit, restoreHabit, saveHabit } from "../actions";
import { SaveHabitSchema, type HabitInput } from "../schemas";

type Call = { method: string; args: unknown[] };
type Answer = { data?: unknown; error: object | null };

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  queries: [] as Call[][],
  answers: [] as Answer[],
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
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
  return { createClient: async () => ({ auth: { getClaims: mocks.claims }, from }) };
});

const ID = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const HABIT: HabitInput = {
  id: null,
  name: "  Lecture ",
  icon: "book-open",
  color: "lavender",
  target: 10,
  unit: " min ",
  days: [5, 1, 5],
  sport: false,
};
const ROW = {
  name: "Lecture",
  icon: "book-open",
  color: "lavender",
  target_per_day: 10,
  unit: "min",
  days_of_week: [1, 5],
};

const argsOf = (method: string) =>
  mocks.queries.flat().flatMap((call) => (call.method === method ? [call.args] : []));

beforeEach(() => {
  mocks.queries.length = 0;
  mocks.answers.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
});

describe("SaveHabitSchema", () => {
  it.each([
    ["nom vide", { name: " " }],
    ["objectif nul", { target: 0 }],
    ["objectif démesuré", { target: 1001 }],
    ["objectif décimal", { target: 1.5 }],
    ["icône inconnue", { icon: "skull" }],
    ["couleur en dur", { color: "#ff0000" }],
    ["unité trop longue", { unit: "x".repeat(21) }],
    ["jour 0", { days: [0] }],
  ])("refuse : %s", (_, patch) => {
    expect(SaveHabitSchema.safeParse({ ...HABIT, ...patch }).success).toBe(false);
  });

  it("une unité vide devient null", () => {
    expect(SaveHabitSchema.parse({ ...HABIT, unit: "  " }).unit).toBeNull();
  });
});

describe("saveHabit", () => {
  it("crée l'habitude nettoyée, rangée à la suite", async () => {
    mocks.answers.push({ data: { position: 3 }, error: null }, { data: { id: ID }, error: null });
    expect(await saveHabit(HABIT)).toEqual({ ok: true, data: ID });
    expect(argsOf("insert")).toEqual([[{ ...ROW, user_id: "user-1", position: 4 }]]);
  });

  it("refuse la 51e habitude active avec un message clair", async () => {
    mocks.answers.push({ data: null, error: null }, { error: { code: "54000" } });
    expect(await saveHabit(HABIT)).toEqual({
      ok: false,
      error: "Tu as déjà 50 habitudes actives. Archive celles qui ne te servent plus.",
    });
  });

  it("modifie seulement une habitude du compte", async () => {
    mocks.answers.push({ data: { id: ID }, error: null });
    expect((await saveHabit({ ...HABIT, id: ID })).ok).toBe(true);
    expect(mocks.queries[0]).toEqual([
      { method: "from", args: ["habits"] },
      { method: "update", args: [ROW] },
      { method: "eq", args: ["id", ID] },
      { method: "eq", args: ["user_id", "user-1"] },
      { method: "select", args: ["id"] },
      { method: "maybeSingle", args: [] },
    ]);
  });

  it("signale une habitude disparue", async () => {
    mocks.answers.push({ data: null, error: null });
    expect(await saveHabit({ ...HABIT, id: ID })).toEqual({
      ok: false,
      error: "Cette habitude n'existe plus.",
    });
  });

  it("refuse sans session", async () => {
    mocks.claims.mockResolvedValue({ data: null });
    expect((await saveHabit(HABIT)).ok).toBe(false);
    expect(mocks.queries).toEqual([]);
  });
});

describe("habitude du sport", () => {
  it("prend la place de l'ancienne habitude sport, puis se marque", async () => {
    mocks.answers.push(
      { error: null },
      { data: { position: 0 }, error: null },
      { data: { id: ID }, error: null },
    );
    expect((await saveHabit({ ...HABIT, sport: true })).ok).toBe(true);
    const [cleared, , inserted] = mocks.queries;
    expect(cleared).toContainEqual({ method: "update", args: [{ metric: null }] });
    expect(cleared).toContainEqual({ method: "eq", args: ["metric", "sport"] });
    expect(cleared).toContainEqual({ method: "eq", args: ["user_id", "user-1"] });
    expect(inserted).toContainEqual({
      method: "insert",
      args: [{ ...ROW, metric: "sport", user_id: "user-1", position: 1 }],
    });
  });

  it("modifiée, elle ne retire le marqueur qu'aux autres", async () => {
    mocks.answers.push({ error: null }, { data: { id: ID }, error: null });
    expect((await saveHabit({ ...HABIT, id: ID, sport: true })).ok).toBe(true);
    expect(mocks.queries[0]).toContainEqual({ method: "neq", args: ["id", ID] });
  });

  it("décochée, elle perd le marqueur sport sans toucher à l'eau", async () => {
    mocks.answers.push({ data: { id: ID }, error: null }, { error: null });
    expect((await saveHabit({ ...HABIT, id: ID })).ok).toBe(true);
    expect(mocks.queries[1]).toEqual([
      { method: "from", args: ["habits"] },
      { method: "update", args: [{ metric: null }] },
      { method: "eq", args: ["id", ID] },
      { method: "eq", args: ["user_id", "user-1"] },
      { method: "eq", args: ["metric", "sport"] },
    ]);
  });
});

describe("archivage et suppression", () => {
  it("archive puis réactive", async () => {
    mocks.answers.push({ data: { id: ID }, error: null }, { data: { id: ID }, error: null });
    expect((await archiveHabit({ id: ID })).ok).toBe(true);
    expect((await restoreHabit({ id: ID })).ok).toBe(true);
    const [archived, restored] = argsOf("update").map(([values]) => values as object);
    expect(archived).toEqual({ archived_at: expect.any(String) });
    expect(restored).toEqual({ archived_at: null });
  });

  it.each([
    ["54000", "Tu as déjà 50 habitudes actives. Archive celles qui ne te servent plus."],
    ["23505", "Une habitude d'hydratation est déjà active. Archive-la d'abord."],
  ])("réactivation refusée (%s)", async (code, error) => {
    mocks.answers.push({ error: { code } });
    expect(await restoreHabit({ id: ID })).toEqual({ ok: false, error });
  });

  it("supprime seulement une habitude du compte", async () => {
    mocks.answers.push({ data: { id: ID }, error: null });
    expect((await deleteHabit({ id: ID })).ok).toBe(true);
    expect(argsOf("delete")).toEqual([[]]);
    expect(argsOf("eq")).toContainEqual(["user_id", "user-1"]);
  });
});
