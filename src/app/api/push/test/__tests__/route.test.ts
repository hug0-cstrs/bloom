import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  claims: null as { sub: string } | null,
  subs: [] as { id: string; endpoint: string; p256dh: string; auth: string }[],
  eq: vi.fn(),
  sendPush: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: async () => ({ data: mocks.claims && { claims: mocks.claims } }) },
    from: () => ({
      select: () => ({
        eq: (column: string, value: string) => {
          mocks.eq(column, value);
          return Promise.resolve({ data: mocks.subs, error: null });
        },
      }),
      delete: () => ({ in: async () => ({ error: null }) }),
    }),
  }),
}));

vi.mock("@/lib/push/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/push/server")>()),
  sendPush: mocks.sendPush,
}));

const { POST } = await import("../route");

let account = 0;
beforeEach(() => {
  // Un compte neuf par test : les compteurs de la limite restent en mémoire.
  mocks.claims = { sub: `user-${++account}` };
  mocks.subs = [{ id: "s1", endpoint: "https://web.push.apple.com/a", p256dh: "p", auth: "a" }];
  mocks.eq.mockReset();
  mocks.sendPush.mockReset().mockResolvedValue("sent");
});

describe("POST /api/push/test", () => {
  it("refuse sans session", async () => {
    mocks.claims = null;
    expect((await POST()).status).toBe(401);
    expect(mocks.sendPush).not.toHaveBeenCalled();
  });

  it("n'écrit qu'aux appareils du compte connecté, avec un texte fixe", async () => {
    const res = await POST();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sent: 1, devices: 1 });
    expect(mocks.eq).toHaveBeenCalledWith("user_id", mocks.claims!.sub);
    expect(mocks.sendPush).toHaveBeenCalledWith(
      mocks.subs[0],
      expect.objectContaining({ body: "Tes rappels arriveront ici.", url: "/" }),
    );
  });

  it("dit qu'aucun appareil n'est abonné", async () => {
    mocks.subs = [];
    expect((await POST()).status).toBe(404);
  });

  it("limite à 5 essais par quart d'heure", async () => {
    for (let i = 0; i < 5; i++) expect((await POST()).status).toBe(200);
    expect((await POST()).status).toBe(429);
    expect(mocks.sendPush).toHaveBeenCalledTimes(5);
  });
});
