import { beforeEach, describe, expect, it, vi } from "vitest";
import { EXPORTED, PAGE_SIZE } from "@/features/account/export";

const mocks = vi.hoisted(() => ({
  claims: null as { sub: string; email?: string } | null,
  rows: {} as Record<string, unknown[]>,
  selects: {} as Record<string, string>,
  failOn: null as string | null,
  readable: true,
}));
vi.mock("@/features/journal/lock", () => ({ isJournalReadable: async () => mocks.readable }));

/** Imite PostgREST : `select` puis `order` puis `range`, avec le plafond de lignes. */
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: async () => ({ data: mocks.claims && { claims: mocks.claims } }) },
    from: (table: string) => ({
      select: (columns: string) => {
        mocks.selects[table] = columns;
        const error = mocks.failOn === table ? { code: "XX000" } : null;
        return {
          maybeSingle: async () => ({ data: mocks.rows[table]?.[0] ?? null, error }),
          order: () => ({
            range: async (from: number, to: number) => ({
              data: error ? null : (mocks.rows[table] ?? []).slice(from, to + 1),
              error,
            }),
          }),
        };
      },
    }),
  }),
}));

const { GET } = await import("../route");

let account = 0;
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims = { sub: `user-${++account}`, email: "camille@exemple.fr" };
  mocks.rows = {
    profiles: [{ display_name: "Camille", timezone: "Pacific/Auckland" }],
    journal_entries: [{ id: "j1", content: "Une belle journée" }],
    push_subscriptions: [{ user_agent: "Safari", created_at: "2026-12-01T08:00:00Z" }],
  };
  mocks.selects = {};
  mocks.failOn = null;
  mocks.readable = true;
});

describe("GET /api/export", () => {
  it("refuse sans session", async () => {
    mocks.claims = null;
    const response = await GET();
    expect(response.status).toBe(401);
    expect(mocks.selects).toEqual({});
  });

  it("ne contourne pas le verrou du journal", async () => {
    mocks.readable = false;
    const response = await GET();
    expect(response.status).toBe(423);
    expect(await response.json()).toEqual({ error: "Journal fermé" });
    expect(mocks.selects).toEqual({});
  });

  it("renvoie un fichier privé, au nom daté du fuseau de la personne", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-21T12:00:00Z"), toFake: ["Date"] });
    const response = await GET();
    vi.useRealTimers();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    // 22 décembre à Auckland quand il est midi à Greenwich.
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="bloom-export-2026-12-22.json"',
    );
    const body = await response.json();
    expect(body).toMatchObject({
      format: "bloom-export",
      version: 1,
      account: { email: "camille@exemple.fr" },
      profile: { display_name: "Camille" },
      journalEntries: [{ id: "j1", content: "Une belle journée" }],
      notificationDevices: [{ user_agent: "Safari" }],
      tasks: [],
    });
  });

  it("n'exporte ni l'identifiant du compte ni les clés des appareils", async () => {
    await GET();
    for (const columns of Object.values(mocks.selects)) {
      expect(columns).not.toMatch(/\buser_id\b|\bendpoint\b|\bp256dh\b|\bauth\b/);
    }
    expect(Object.keys(mocks.selects).sort()).toEqual(
      [...Object.keys(EXPORTED), "profiles"].sort(),
    );
  });

  it("lit page par page au-delà du plafond de l'API", async () => {
    mocks.rows.habit_logs = Array.from({ length: PAGE_SIZE + 3 }, (_, i) => ({ id: i }));
    const body = await (await GET()).json();
    expect(body.habitLogs).toHaveLength(PAGE_SIZE + 3);
  });

  it("répond 500 sans rien dire du contenu si une lecture échoue", async () => {
    mocks.failOn = "journal_entries";
    const response = await GET();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Erreur interne" });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("Une belle");
  });

  it("limite à 5 exports par quart d'heure", async () => {
    for (let i = 0; i < 5; i++) expect((await GET()).status).toBe(200);
    expect((await GET()).status).toBe(429);
  });
});
