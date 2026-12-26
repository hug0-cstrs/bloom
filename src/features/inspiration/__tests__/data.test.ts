// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { deleteInspiration, restoreImage } from "../actions";
import { getImages } from "../queries";

type Call = [method: string, ...args: unknown[]];

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  refresh: vi.fn(),
  calls: [] as [string, ...unknown[]][],
  answer: { data: null, error: null } as { data: unknown; error: object | null },
}));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
const client = vi.hoisted(() => {
  /** Note chaque appel et rend la réponse prévue. */
  const query: object = new Proxy(
    {},
    {
      get: (_, method: string) =>
        method === "then"
          ? (resolve: (value: unknown) => void) => resolve(mocks.answer)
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
const IMAGE = { id: ID, width: 1200, height: 1600, createdAt: "2026-12-26T07:15:00+00:00" };
const has = (...call: Call) => expect(mocks.calls).toContainEqual(call);

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.answer = { data: null, error: null };
  mocks.refresh.mockReset();
  mocks.claims.mockReset().mockResolvedValue({ data: { claims: { sub: "user-1" } } });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it("lit les images du compte, sans les citations", async () => {
  const { createdAt, ...row } = IMAGE;
  mocks.answer.data = [{ ...row, created_at: createdAt }];
  expect(await getImages()).toEqual([IMAGE]);
  has("eq", "user_id", "user-1");
  has("is", "quote", null);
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
  expect((await restoreImage(IMAGE)).ok).toBe(true);
  const { createdAt, ...row } = IMAGE;
  has("insert", { ...row, created_at: createdAt, user_id: "user-1" });
  mocks.answer.error = { code: "54000" };
  expect(await restoreImage(IMAGE)).toEqual({
    ok: false,
    error: "Tu as déjà 500 inspirations. Supprimes-en une pour continuer.",
  });
});

it("n'écrit rien sans session ni avec des valeurs invalides", async () => {
  expect((await deleteInspiration({ id: "ciel" })).ok).toBe(false);
  expect((await restoreImage({ ...IMAGE, width: 0 })).ok).toBe(false);
  mocks.claims.mockResolvedValue({ data: null });
  expect((await deleteInspiration({ id: ID })).ok).toBe(false);
  expect((await restoreImage(IMAGE)).ok).toBe(false);
  expect(mocks.calls).toEqual([]);
});
