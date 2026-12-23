import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  result: { data: 30 as number | null, error: null as { code: string } | null },
}));

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ rpc: async () => mocks.result }),
}));

const { GET } = await import("../route");

describe("GET /api/reminders/health", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("répond 200 quand le dispatch vient de tourner", async () => {
    mocks.result = { data: 30, error: null };
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ reminders: "ok" });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("répond 503 après 10 minutes de silence", async () => {
    mocks.result = { data: 601, error: null };
    expect((await GET()).status).toBe(503);
  });

  it("répond 503 si le dispatch n'a jamais tourné", async () => {
    mocks.result = { data: null, error: null };
    expect((await GET()).status).toBe(503);
  });

  it("répond 503 sans détail si la base répond en erreur", async () => {
    mocks.result = { data: null, error: { code: "XX000" } };
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ reminders: "silent" });
  });
});
