import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setEnergy, setSleep } from "../actions";

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  upsert: vi.fn(),
  timezone: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: mocks.claims },
    from: (table: string) =>
      table === "profiles"
        ? { select: () => ({ eq: () => ({ single: mocks.timezone }) }) }
        : { upsert: mocks.upsert },
  }),
}));

beforeEach(() => {
  // Lundi 21 décembre 2026, 9 h à Paris.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-21T08:00:00Z"));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
  mocks.timezone.mockResolvedValue({ data: { timezone: "Europe/Paris" }, error: null });
  mocks.upsert.mockResolvedValue({ error: null });
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("setSleep et setEnergy", () => {
  it("note la nuit et l'énergie du jour, sans toucher au reste du relevé", async () => {
    expect((await setSleep({ date: "2026-12-21", minutes: 440 })).ok).toBe(true);
    expect((await setEnergy({ date: "2026-12-20", energy: 4 })).ok).toBe(true);
    expect(mocks.upsert.mock.calls).toEqual([
      [
        { checkin_date: "2026-12-21", sleep_minutes: 440, user_id: "user-1" },
        { onConflict: "user_id,checkin_date" },
      ],
      [
        { checkin_date: "2026-12-20", energy: 4, user_id: "user-1" },
        { onConflict: "user_id,checkin_date" },
      ],
    ]);
  });

  it("refuse l'avenir, le trop lointain et les valeurs impossibles", async () => {
    expect(await setSleep({ date: "2026-12-22", minutes: 440 })).toEqual({
      ok: false,
      error: "Cette journée ne peut pas être notée.",
    });
    expect((await setEnergy({ date: "2025-12-01", energy: 3 })).ok).toBe(false);
    expect((await setEnergy({ date: "2026-12-21", energy: 6 })).ok).toBe(false);
    expect((await setSleep({ date: "2026-12-21", minutes: 1441 })).ok).toBe(false);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("efface une nuit, et refuse sans session", async () => {
    expect((await setSleep({ date: "2026-12-21", minutes: null })).ok).toBe(true);
    mocks.claims.mockResolvedValue({ data: null });
    expect((await setEnergy({ date: "2026-12-21", energy: 3 })).ok).toBe(false);
    expect(mocks.upsert).toHaveBeenCalledOnce();
  });
});
