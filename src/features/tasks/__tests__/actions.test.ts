import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTask, deleteTask, reorderTasks, restoreTask, updateTask } from "../actions";

type Call = { method: string; args: unknown[] };
type Answer = { data?: unknown; count?: number; error: object | null };

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  queries: [] as Call[][],
  answers: [] as Answer[],
  rpc: vi.fn(),
}));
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
  return {
    createClient: async () => ({ auth: { getClaims: mocks.claims }, from, rpc: mocks.rpc }),
  };
});

const ID = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const TASK = {
  title: "  Appeler la banque ",
  notes: " ",
  dueDate: "2026-12-21",
  dueTime: "10:30",
  isPriority: true,
};
const ROW = {
  title: "Appeler la banque",
  notes: null,
  due_date: "2026-12-21",
  due_time: "10:30",
  is_priority: true,
};

const argsOf = (method: string) =>
  mocks.queries.flat().flatMap((call) => (call.method === method ? [call.args] : []));

beforeEach(() => {
  mocks.queries.length = 0;
  mocks.answers.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
});

describe("createTask", () => {
  it("nettoie la saisie et range la tâche à la suite", async () => {
    mocks.answers.push({ count: 2, error: null }, { data: { position: 4 }, error: null });
    expect((await createTask(TASK)).ok).toBe(true);
    expect(argsOf("insert")).toEqual([[{ ...ROW, position: 5, user_id: "user-1" }]]);
  });

  it("refuse une quatrième priorité", async () => {
    mocks.answers.push({ count: 3, error: null });
    expect(await createTask(TASK)).toEqual({
      ok: false,
      error: "Tu as déjà 3 priorités ce jour-là. Garde l'essentiel.",
    });
    expect(argsOf("insert")).toEqual([]);
  });

  it("accepte une tâche sans date, et ignore alors l'heure", async () => {
    expect((await createTask({ ...TASK, dueDate: null })).ok).toBe(true);
    expect(argsOf("insert")[0]).toEqual([
      { ...ROW, due_date: null, due_time: null, position: 0, user_id: "user-1" },
    ]);
  });

  it.each([
    { ...TASK, title: "  " },
    { ...TASK, title: "x".repeat(201) },
    { ...TASK, notes: "x".repeat(5001) },
    { ...TASK, dueDate: "demain" },
    { ...TASK, dueTime: "25:00" },
  ])("refuse une saisie invalide (%#)", async (task) => {
    expect((await createTask(task)).ok).toBe(false);
    expect(mocks.queries).toEqual([]);
  });

  it("refuse sans session", async () => {
    mocks.claims.mockResolvedValue({ data: null });
    expect((await createTask(TASK)).ok).toBe(false);
    expect(mocks.queries).toEqual([]);
  });
});

describe("updateTask", () => {
  it("ne compte pas la tâche modifiée parmi les priorités, et reste dans le compte", async () => {
    mocks.answers.push({ count: 2, error: null }, { data: { id: ID }, error: null });
    expect((await updateTask({ id: ID, ...TASK })).ok).toBe(true);
    expect(argsOf("neq")).toEqual([["id", ID]]);
    expect(argsOf("update")).toEqual([[ROW]]);
    expect(argsOf("eq").filter(([column]) => column === "user_id")).toHaveLength(2);
  });

  it("signale une tâche disparue", async () => {
    expect(await updateTask({ id: ID, ...TASK, isPriority: false })).toEqual({
      ok: false,
      error: "Cette tâche n'existe plus.",
    });
  });
});

it("une tâche supprimée revient à l'identique", async () => {
  const row = {
    ...ROW,
    id: ID,
    position: 3,
    completed_at: null,
    created_at: "2026-12-20T08:00:00.123456+00:00",
  };
  mocks.answers.push({ data: { ...row, user_id: "user-1", updated_at: "x" }, error: null });
  const deleted = await deleteTask({ id: ID });
  if (!deleted.ok) throw new Error(deleted.error);
  expect(argsOf("eq")).toContainEqual(["user_id", "user-1"]);

  expect((await restoreTask(deleted.data)).ok).toBe(true);
  expect(argsOf("insert")).toEqual([[{ ...row, user_id: "user-1" }]]);
});

describe("reorderTasks", () => {
  const ids = [ID, "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f61"];
  it("envoie la liste entière en une fois", async () => {
    mocks.rpc.mockResolvedValue({ error: null });
    expect(await reorderTasks({ ids })).toMatchObject({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith("reorder_tasks", { p_ids: ids });
  });
  it("explique qu'une tâche a disparu", async () => {
    mocks.rpc.mockResolvedValue({ error: { code: "P0002" } });
    expect(await reorderTasks({ ids })).toEqual({
      ok: false,
      error: "Ta liste a changé entre-temps. Réessaie.",
    });
  });
  it("refuse une liste invalide ou une session absente sans toucher à la base", async () => {
    mocks.rpc.mockClear();
    expect(await reorderTasks({ ids: ["x"] })).toMatchObject({ ok: false });
    mocks.claims.mockResolvedValue({ data: null });
    expect(await reorderTasks({ ids })).toMatchObject({ ok: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
