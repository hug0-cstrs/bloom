// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createChallenge, readChallenge } from "../passkey-challenge";
import { fakeAuthenticator, type Ceremony } from "./fake-authenticator";

type Row = Record<string, unknown> & { id: string; user_id: string };
const mocks = vi.hoisted(() => ({
  claims: null as object | null,
  site: "https://bloom.example" as string | null,
  jar: new Map<string, string>(),
  rows: [] as Row[],
  insertError: null as object | null,
  spent: new Map<string, number>(),
}));

/** Imite PostgREST pour une seule table. */
const supabase = vi.hoisted(() => {
  function query(act: (found: Row[]) => void) {
    const filters: [string, unknown][] = [];
    const chain = {
      eq: (column: string, value: unknown) => (filters.push([column, value]), chain),
      order: () => chain,
      then: (resolve: (value: object) => void) => {
        const found = mocks.rows.filter((row) => filters.every(([c, v]) => row[c] === v));
        act(found);
        resolve({ data: found, error: null });
      },
    };
    return chain;
  }
  return {
    auth: { getClaims: async () => ({ data: mocks.claims && { claims: mocks.claims } }) },
    from: () => ({
      select: () => query(() => undefined),
      update: (values: object) =>
        query((found) => found.forEach((row) => Object.assign(row, values))),
      delete: () =>
        query((found) => (mocks.rows = mocks.rows.filter((row) => !found.includes(row)))),
      insert: (row: Omit<Row, "id">) => ({
        select: () => ({
          single: async () => {
            if (mocks.insertError) return { data: null, error: mocks.insertError };
            const saved = { created_at: "2026-12-25T23:30:00Z", ...row, id: crypto.randomUUID() };
            mocks.rows.push(saved as unknown as Row);
            return { data: { id: saved.id }, error: null };
          },
        }),
      }),
    }),
  };
});
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2)" }),
  cookies: async () => ({
    get: (name: string) => (mocks.jar.has(name) ? { value: mocks.jar.get(name) } : undefined),
    set: (name: string, value: string) => mocks.jar.set(name, value),
    delete: (name: string) => mocks.jar.delete(name),
  }),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/env", () => ({ getSiteUrl: () => mocks.site && new URL(mocks.site) }));
vi.mock("@/lib/env.server", () => ({ getJournalLockKey: () => Buffer.alloc(32, 7) }));
vi.mock("@/lib/rate-limit", () => ({
  allowAttempt: async (key: string, max: number) => {
    const count = (mocks.spent.get(key) ?? 0) + 1;
    mocks.spent.set(key, count);
    return count <= max;
  },
}));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase, userId: ALICE }) }));
vi.mock("@/features/profile/queries", () => ({
  getProfile: async () => ({ journalLock: true, timeZone: "Europe/Paris" }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => supabase }));

const ALICE = "aaaaaaaa-0000-4000-8000-000000000001";
const BOB = "bbbbbbbb-0000-4000-8000-000000000002";
const NOW = new Date("2026-12-25T20:00:00Z");
const MINUTE = 60_000;

const passkeys = await import("../passkeys");
const { addPasskey, openWithPasskey, recallPasskey, removePasskey, requestPasskey } =
  await import("../passkey-actions");
const server = supabase as unknown as Parameters<typeof passkeys.preparePasskey>[0];

const signIn = (sub: string, session_id = "s1") =>
  (mocks.claims = { sub, session_id, email: "a@exemple.fr" });
const isOpen = () => mocks.jar.has("bloom-journal");
const REFUSED = { ok: false, error: "Cet appareil n'a pas été reconnu. Écris ton mot de passe." };
const EXPIRED = { ok: false, error: "La demande a expiré. Recommence." };

/** Ajoute un appareil comme le ferait l'écran, une fois le mot de passe accepté. */
async function addDevice(device = fakeAuthenticator(), ceremony: Ceremony = {}) {
  const options = await passkeys.preparePasskey(server);
  return { device, result: await addPasskey(device.create(options!.challenge, ceremony)) };
}

async function ask() {
  const asked = await requestPasskey({});
  if (!asked.ok) throw new Error(asked.error);
  return asked.data;
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  signIn(ALICE);
  mocks.site = "https://bloom.example";
  mocks.jar.clear();
  mocks.rows = [];
  mocks.insertError = null;
  mocks.spent.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("demande signée", () => {
  const session = { userId: ALICE, sessionId: "s1" };
  const key = Buffer.alloc(32, 7);
  const challenge = createChallenge("open", session, key).toString("base64url");

  it("est unique, et vaut cinq minutes", () => {
    const now = NOW.getTime();
    const mine = createChallenge("open", session, key, now).toString("base64url");
    expect(createChallenge("open", session, key, now).toString("base64url")).not.toBe(mine);
    expect(readChallenge(mine, "open", session, key, now + 5 * MINUTE - 1)).toMatch(/^[0-9a-f]+$/);
    expect(readChallenge(mine, "open", session, key, now + 5 * MINUTE)).toBeNull();
  });

  it.each([
    ["un autre usage", "add", session, key],
    ["un autre compte", "open", { ...session, userId: BOB }, key],
    ["une autre connexion", "open", { ...session, sessionId: "s2" }, key],
    ["une autre clé", "open", session, Buffer.alloc(32, 8)],
  ] as const)("est refusée pour %s", (_, purpose, who, secret) => {
    expect(readChallenge(challenge, purpose, who, secret, 0)).toBeNull();
  });

  it.each(["", "ouvert", challenge.slice(4), `B${challenge.slice(1)}`])("refuse « %s »", (text) => {
    expect(readChallenge(text, "open", session, key, 0)).toBeNull();
  });
});

describe("ajouter un appareil", () => {
  it("garde la clé publique, le type et la date, sans ouvrir le journal", async () => {
    const { device, result } = await addDevice();
    expect(result).toEqual({ ok: true, data: undefined });
    expect(mocks.rows).toEqual([
      expect.objectContaining({ user_id: ALICE, credential_id: device.id, device: "iphone" }),
    ]);
    expect(isOpen()).toBe(false);
    expect(await passkeys.getPasskeys()).toEqual({
      device: "iphone",
      here: true,
      // 0 h 30 à Paris : déjà le lendemain.
      list: [{ id: mocks.rows[0]!.id, device: "iphone", addedOn: "26 décembre", here: true }],
    });
  });

  it("exige la reconnaissance de la personne, et écarte les appareils déjà ajoutés", async () => {
    const { device } = await addDevice();
    const options = await passkeys.preparePasskey(server);
    expect(options).toMatchObject({
      rp: { id: "bloom.example", name: "Bloom" },
      attestation: "none",
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" },
      excludeCredentials: [{ id: device.id }],
    });
  });

  it.each<[string, Ceremony]>([
    ["sans visage, empreinte ni code", { verified: false }],
    ["depuis un autre site", { origin: "https://bloom.exemple" }],
    ["pour un autre site", { rpId: "exemple.fr" }],
  ])("refuse %s", async (_, ceremony) => {
    expect((await addDevice(undefined, ceremony)).result.ok).toBe(false);
    expect(mocks.rows).toEqual([]);
  });

  it("refuse sans mot de passe : une demande d'ouverture ne permet pas d'ajouter", async () => {
    await addDevice();
    const { challenge } = await ask();
    expect(await addPasskey(fakeAuthenticator().create(challenge))).toEqual(EXPIRED);
    expect(await addPasskey(fakeAuthenticator().create("bidon"))).toEqual(EXPIRED);
    expect(mocks.rows).toHaveLength(1);
  });

  it("refuse un certificat d'appareil sans jamais appeler une autre machine", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const format of ["packed", "apple", "tpm", "android-key", "fido-u2f"]) {
      const options = await passkeys.preparePasskey(server);
      const statement = new Map([["x5c", [Buffer.from("certificat")]]]);
      const answer = fakeAuthenticator().create(options!.challenge, { format, statement });
      expect((await addPasskey(answer)).ok).toBe(false);
    }
    expect(mocks.rows).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("dit quand il y a déjà dix appareils", async () => {
    mocks.insertError = { code: "54000" };
    expect((await addDevice()).result).toEqual({
      ok: false,
      error: "Tu as déjà 10 appareils. Retires-en un pour ajouter celui-ci.",
    });
  });
});

describe("ouvrir le journal", () => {
  it("ouvre avec la signature de l'appareil, et suit son compteur", async () => {
    const { device } = await addDevice();
    const request = await ask();
    expect(request).toMatchObject({ rpId: "bloom.example", ids: [device.id] });
    expect(await openWithPasskey(device.sign(request.challenge, { counter: 4 }))).toEqual({
      ok: true,
      data: undefined,
    });
    expect(isOpen()).toBe(true);
    expect(mocks.rows[0]).toMatchObject({ counter: 4 });
  });

  it("ne sert qu'une fois, et cinq minutes", async () => {
    const { device } = await addDevice();
    const answer = device.sign((await ask()).challenge);
    await openWithPasskey(answer);
    mocks.jar.delete("bloom-journal");
    expect(await openWithPasskey(answer)).toEqual(EXPIRED);

    const late = await ask();
    vi.setSystemTime(NOW.getTime() + 5 * MINUTE);
    expect(await openWithPasskey(device.sign(late.challenge))).toEqual(EXPIRED);
    expect(isOpen()).toBe(false);
  });

  it.each<[string, Ceremony]>([
    ["sans visage, empreinte ni code", { verified: false }],
    ["depuis un autre site", { origin: "https://bloom.exemple" }],
    ["pour un autre site", { rpId: "exemple.fr" }],
    ["un compteur qui recule", { counter: 2 }],
  ])("refuse %s", async (_, ceremony) => {
    const { device } = await addDevice(undefined, { counter: 3 });
    const answer = device.sign((await ask()).challenge, { counter: 9, ...ceremony });
    expect(await openWithPasskey(answer)).toEqual(REFUSED);
    expect(isOpen()).toBe(false);
  });

  it("refuse la signature d'un autre appareil, même sous un nom connu", async () => {
    const { device } = await addDevice();
    const other = fakeAuthenticator();
    expect(await openWithPasskey(other.sign((await ask()).challenge))).toEqual(REFUSED);
    const forged = { ...other.sign((await ask()).challenge), id: device.id };
    expect(await openWithPasskey(forged)).toEqual(REFUSED);
    expect(isOpen()).toBe(false);
  });

  it("l'appareil d'Alice n'ouvre pas le journal de Bob, ni une autre connexion", async () => {
    const { device } = await addDevice();
    const mine = await ask();
    signIn(ALICE, "s2");
    expect(await openWithPasskey(device.sign(mine.challenge))).toEqual(EXPIRED);
    signIn(BOB);
    expect(await requestPasskey({})).toEqual(REFUSED);
    const challenge = createChallenge(
      "open",
      { userId: BOB, sessionId: "s1" },
      Buffer.alloc(32, 7),
    ).toString("base64url");
    expect(await openWithPasskey(device.sign(challenge))).toEqual(REFUSED);
    expect(isOpen()).toBe(false);
  });

  it("limite les essais", async () => {
    const { device } = await addDevice();
    mocks.spent.set(`journal-key:${ALICE}`, 30);
    const result = await openWithPasskey(device.sign((await ask()).challenge));
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("Trop d'essais") });
  });
});

describe("appareils connus", () => {
  it("ne propose que la clé de cet appareil, ou toutes s'il ne sait plus laquelle", async () => {
    const first = (await addDevice()).device;
    const second = (await addDevice()).device;
    expect((await ask()).ids).toEqual([second.id]);
    await recallPasskey({});
    expect((await ask()).ids).toEqual([first.id, second.id]);
    expect((await passkeys.getPasskeys()).list.map((key) => key.here)).toEqual([false, false]);
    mocks.jar.clear();
    expect(await requestPasskey({})).toEqual(REFUSED);
    expect(await passkeys.getPasskeys()).toMatchObject({ here: false });
  });

  it("retire un appareil : il n'ouvre plus rien", async () => {
    const { device } = await addDevice();
    const { challenge } = await ask();
    await removePasskey({ id: mocks.rows[0]!.id });
    expect(await openWithPasskey(device.sign(challenge))).toEqual(REFUSED);
    expect(await passkeys.getPasskeys()).toMatchObject({ here: false, list: [] });
  });

  it("oublie tout avec le verrou, sans toucher aux autres comptes", async () => {
    await addDevice();
    mocks.rows.push({ id: "bob", user_id: BOB });
    await passkeys.forgetPasskeys(server, ALICE);
    expect(mocks.rows.map((row) => row.id)).toEqual(["bob"]);
    expect(mocks.jar.size).toBe(0);
  });

  it("sans adresse fixe (préversion), n'est pas proposé", async () => {
    await addDevice();
    mocks.site = null;
    expect(await passkeys.preparePasskey(server)).toBeUndefined();
    expect(await passkeys.getPasskeys()).toMatchObject({ here: false, list: [] });
    expect(await requestPasskey({})).toEqual(REFUSED);
  });
});
