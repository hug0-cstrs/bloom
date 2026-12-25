// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openToken, isOpenToken } from "../lock-token";

const mocks = vi.hoisted(() => ({
  claims: null as object | null,
  lock: true,
  jar: new Map<string, string>(),
  cookie: null as object | null,
  profileReads: 0,
  journalReads: 0,
}));
const supabase = vi.hoisted(() => {
  const query = {
    select: () => query,
    eq: () => query,
    single: async () => (mocks.profileReads++, { data: { journal_lock: mocks.lock }, error: null }),
  };
  return {
    auth: { getClaims: async () => ({ data: mocks.claims && { claims: mocks.claims } }) },
    from: (table: string) => {
      if (table !== "profiles") mocks.journalReads++;
      return query;
    },
    rpc: () => (mocks.journalReads++, query),
  };
});
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (mocks.jar.has(name) ? { value: mocks.jar.get(name) } : undefined),
    set: (name: string, value: string, options: object) => {
      mocks.jar.set(name, value);
      mocks.cookie = options;
    },
    delete: (name: string) => mocks.jar.delete(name),
  }),
}));
vi.mock("@/lib/env.server", () => ({ getJournalLockKey: () => Buffer.alloc(32, 7) }));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase, userId: "a" }) }));
vi.mock("@/features/profile/queries", () => ({
  getProfile: async () => ({ journalLock: mocks.lock, timeZone: "Europe/Paris" }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => supabase }));

const lock = await import("../lock");
const queries = await import("../queries");
const { POST } = await import("@/app/api/journal/verrou/route");
type Server = Parameters<typeof lock.openJournalHere>[0];
const server = supabase as unknown as Server;

const NOW = new Date("2026-12-25T20:00:00Z");
const MINUTE = 60_000;
const KEY = Buffer.alloc(32, 7);
const ALICE = { userId: "a", sessionId: "s1" };

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  mocks.claims = { sub: "a", session_id: "s1", email: "a@exemple.fr" };
  mocks.lock = true;
  mocks.jar.clear();
  mocks.profileReads = 0;
  mocks.journalReads = 0;
});
afterEach(() => void vi.useRealTimers());

describe("jeton d'ouverture", () => {
  const until = NOW.getTime() + MINUTE;
  const token = openToken(ALICE, until, KEY);

  it("vaut pour sa session, jusqu'à son heure", () => {
    expect(isOpenToken(token, ALICE, KEY)).toBe(true);
    expect(isOpenToken(token, ALICE, KEY, until)).toBe(false);
  });

  it.each([
    ["un autre compte", token, { ...ALICE, userId: "b" }, KEY],
    ["une autre connexion", token, { ...ALICE, sessionId: "s2" }, KEY],
    ["une autre clé", token, ALICE, Buffer.alloc(32, 8)],
    ["une heure repoussée", token.replace(String(until), String(until + MINUTE)), ALICE, KEY],
    ["une signature vide", `${until}.`, ALICE, KEY],
    ["n'importe quoi", "ouvert", ALICE, KEY],
  ])("refuse %s", (_, value, session, key) => {
    expect(isOpenToken(value, session, key)).toBe(false);
  });
});

describe("verrou du journal", () => {
  it("sans verrou, le journal est ouvert", async () => {
    mocks.lock = false;
    expect(await lock.getJournalLock()).toMatchObject({ enabled: false, open: true });
    expect(await lock.isJournalReadable(server)).toBe(true);
    await expect(lock.requireOpenJournal()).resolves.toMatchObject({ userId: "a" });
  });

  it("s'ouvre pour cinq minutes, puis se referme", async () => {
    expect(await lock.isJournalReadable(server)).toBe(false);
    await expect(lock.requireOpenJournal()).rejects.toThrow("Ton journal est fermé");

    expect(await lock.openJournalHere(server)).toBe(true);
    expect(mocks.cookie).toMatchObject({ httpOnly: true, sameSite: "strict", maxAge: 300 });
    vi.setSystemTime(NOW.getTime() + 5 * MINUTE - 1);
    expect(await lock.getJournalLock()).toMatchObject({ enabled: true, open: true });
    expect(await lock.isJournalReadable(server)).toBe(true);
    vi.setSystemTime(NOW.getTime() + 5 * MINUTE);
    expect(await lock.getJournalLock()).toMatchObject({ open: false });
    expect(await lock.isJournalReadable(server)).toBe(false);
  });

  it("reste fermé après une nouvelle connexion", async () => {
    await lock.openJournalHere(server);
    mocks.claims = { sub: "a", session_id: "s2" };
    expect(await lock.isJournalReadable(server)).toBe(false);
  });

  it("sans numéro de session, un verrou mis ne s'ouvre pas", async () => {
    mocks.claims = { sub: "a" };
    expect(await lock.openJournalHere(server)).toBe(false);
    expect(await lock.isJournalReadable(server)).toBe(false);
    mocks.lock = false;
    expect(await lock.isJournalReadable(server)).toBe(true);
  });

  it("sans session, rien ne s'ouvre", async () => {
    mocks.claims = null;
    expect(await lock.openJournalHere(server)).toBe(false);
    expect(await lock.isJournalReadable(server)).toBe(false);
    expect((await POST()).status).toBe(401);
  });

  it("se prolonge tant que l'app est affichée, mais ne s'ouvre pas ainsi", async () => {
    expect((await POST()).status).toBe(409);
    expect(mocks.jar.size).toBe(0);
    await lock.openJournalHere(server);
    vi.setSystemTime(NOW.getTime() + 4 * MINUTE);
    expect((await POST()).status).toBe(204);
    vi.setSystemTime(NOW.getTime() + 8 * MINUTE);
    expect(await lock.isJournalReadable(server)).toBe(true);
    vi.setSystemTime(NOW.getTime() + 9 * MINUTE);
    expect((await POST()).status).toBe(409);
  });

  it("fermé, aucune lecture du journal n'atteint la base", async () => {
    const day = "2026-12-25" as never;
    const reads: Record<keyof typeof queries, () => Promise<unknown>> = {
      getEntry: () => queries.getEntry("x"),
      getEntries: () => queries.getEntries({ limit: 10, filter: "tout", day: null }),
      findEntries: () => queries.findEntries("lac"),
      findByKeyword: () => queries.findByKeyword("lac"),
      getKeywords: () => queries.getKeywords(),
      getMonth: () => queries.getMonth([day]),
      getMoments: () => queries.getMoments([day]),
    };
    // Une nouvelle lecture doit être ajoutée ici, donc protégée.
    expect(Object.keys(reads).sort()).toEqual(Object.keys(queries).sort());
    for (const read of Object.values(reads)) {
      await expect(read()).rejects.toThrow("Ton journal est fermé");
    }
    expect(mocks.journalReads).toBe(0);
  });
});
