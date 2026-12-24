import { beforeEach, describe, expect, it, vi } from "vitest";

const SOURCE = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

const mocks = vi.hoisted(() => ({ due: [] as object[], sendPush: vi.fn() }));

vi.mock("@/lib/env.server", () => ({ getCronSecret: () => "secret-de-test" }));
vi.mock("@/lib/push/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/push/server")>()),
  sendPush: mocks.sendPush,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async (name: string) => ({
      data: name === "claim_due_reminders" ? mocks.due : 0,
      error: null,
    }),
    from: (table: string) => ({
      select: () => ({
        in: async () => ({
          data:
            table === "push_subscriptions"
              ? [{ id: "s1", user_id: "u1", endpoint: "e", p256dh: "p", auth: "a" }]
              : table === "tasks"
                ? [{ id: SOURCE, name: "Finir le dossier" }]
                : [],
          error: null,
        }),
      }),
    }),
  }),
}));

const { POST } = await import("../route");

const call = (secret: string) =>
  POST(
    new Request("https://bloom.example/api/reminders/dispatch", {
      method: "POST",
      headers: { authorization: `Bearer ${secret}` },
    }),
  );

/** Un rappel créé avant que l'adresse soit calculée à l'envoi : la colonne `url` dit « / ». */
const due = (id: string, source_type: string | null) => ({
  id,
  user_id: "u1",
  title: "Appeler maman",
  body: "Un petit mot de toi, pour toi.",
  url: "/",
  source_type,
  source_id: source_type && SOURCE,
});

beforeEach(() => {
  mocks.sendPush.mockReset().mockResolvedValue("sent");
});

describe("POST /api/reminders/dispatch", () => {
  it("chaque notification ouvre son élément, même pour un ancien rappel", async () => {
    mocks.due = [due("r1", null), due("r2", "task"), due("r3", "habit"), due("r4", "routine")];
    const response = await call("secret-de-test");
    expect(await response.json()).toMatchObject({ sent: 4, failed: 0 });
    expect(mocks.sendPush.mock.calls.map(([, payload]) => payload.url)).toEqual([
      "/planning?rappel=r1",
      `/planning?tache=${SOURCE}`,
      "/suivi",
      `/routines/${SOURCE}/lecture`,
    ]);
  });

  it("refuse un mauvais secret, sans rien envoyer", async () => {
    mocks.due = [due("r1", null)];
    expect((await call("autre")).status).toBe(401);
    expect(mocks.sendPush).not.toHaveBeenCalled();
  });
});
