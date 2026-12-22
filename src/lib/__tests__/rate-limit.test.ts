import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  calls: [] as { p_key: string; p_max: number }[],
  result: { data: true as boolean | null, error: null as { code: string } | null },
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc: async (_name: string, args: { p_key: string; p_max: number }) => {
      mocks.calls.push(args);
      return mocks.result;
    },
  }),
}));

const { allowAttempt } = await import("../rate-limit");

describe("allowAttempt", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:55321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    mocks.calls = [];
    mocks.result = { data: true, error: null };
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("n'envoie à la base qu'une empreinte, jamais l'e-mail ni l'IP", async () => {
    await allowAttempt("sign-in:1.2.3.4:camille@example.com", 10);
    const [{ p_key, p_max }] = mocks.calls;
    expect(p_key).toMatch(/^[0-9a-f]{64}$/);
    expect(p_key).not.toContain("1.2.3.4");
    expect(p_max).toBe(10);
  });

  it("donne toujours la même empreinte pour la même clé, et une autre pour une autre clé", async () => {
    await allowAttempt("sign-in:1.2.3.4", 30);
    await allowAttempt("sign-in:1.2.3.4", 30);
    await allowAttempt("sign-in:5.6.7.8", 30);
    const [a, b, c] = mocks.calls.map((call) => call.p_key);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it("suit la réponse de la base", async () => {
    mocks.result = { data: false, error: null };
    expect(await allowAttempt("export:u1", 5)).toBe(false);
  });

  it("table pleine (réponse nulle) : le frein en mémoire prend le relais", async () => {
    mocks.result = { data: null, error: null };
    const results = [];
    for (let i = 0; i < 3; i++) results.push(await allowAttempt("sign-in:9.9.9.9", 2));
    expect(results).toEqual([true, true, false]);
  });

  it("base en erreur : le frein en mémoire prend le relais", async () => {
    mocks.result = { data: null, error: { code: "PGRST301" } };
    const results = [];
    for (let i = 0; i < 3; i++) results.push(await allowAttempt("push-test:u2", 2));
    expect(results).toEqual([true, true, false]);
  });
});
