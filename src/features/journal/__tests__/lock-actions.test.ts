import { beforeEach, describe, expect, it, vi } from "vitest";
import { openJournal, setJournalLock } from "../lock-actions";

const mocks = vi.hoisted(() => ({
  reauthenticate: vi.fn(),
  openJournalHere: vi.fn(),
  closeJournalHere: vi.fn(),
  update: vi.fn(),
  signOut: vi.fn(),
  preparePasskey: vi.fn(),
  forgetPasskeys: vi.fn(),
}));
vi.mock("../passkeys", () => ({
  preparePasskey: mocks.preparePasskey,
  forgetPasskeys: mocks.forgetPasskeys,
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/features/auth/reauth", () => ({
  reauthenticate: mocks.reauthenticate,
  isFormState: (value: object) => !("fresh" in value),
}));
vi.mock("../lock", () => ({
  openJournalHere: mocks.openJournalHere,
  closeJournalHere: mocks.closeJournalHere,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => ({
      update: (values: object) => ({
        eq: async (column: string, value: string) => (
          mocks.update(table, values, column, value),
          { error: null }
        ),
      }),
    }),
  }),
}));

const OPTIONS = { challenge: "demande" };
const REFUSED = { fieldErrors: { password: "Ce mot de passe n'est pas le bon." } };

function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries(values).forEach(([name, value]) => data.set(name, value));
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.reauthenticate.mockResolvedValue({
    fresh: { auth: { signOut: mocks.signOut } },
    userId: "alice",
  });
  mocks.openJournalHere.mockResolvedValue(true);
  mocks.preparePasskey.mockResolvedValue(OPTIONS);
});

describe("openJournal", () => {
  it("ouvre avec le bon mot de passe, avec son propre compteur d'essais", async () => {
    expect(await openJournal({}, form({ password: "secret" }))).toEqual({ done: true });
    expect(mocks.reauthenticate).toHaveBeenCalledWith(
      expect.anything(),
      "password",
      "secret",
      10,
      "journal",
    );
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.openJournalHere).toHaveBeenCalledOnce();
  });

  it("reste fermé avec un mauvais mot de passe, ou sans mot de passe", async () => {
    mocks.reauthenticate.mockResolvedValue(REFUSED);
    expect(await openJournal({}, form({ password: "faux" }))).toEqual(REFUSED);
    expect(await openJournal({}, form({}))).toHaveProperty("fieldErrors.password");
    expect(mocks.openJournalHere).not.toHaveBeenCalled();
  });
});

describe("setJournalLock", () => {
  it("permet d'ajouter un appareil sans toucher au verrou", async () => {
    expect(await setJournalLock({}, form({ password: "secret", lock: "add" }))).toEqual({
      done: true,
      passkey: OPTIONS,
    });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.closeJournalHere).not.toHaveBeenCalled();
  });

  it("ne donne pas de quoi ajouter un appareil sans le bon mot de passe", async () => {
    mocks.reauthenticate.mockResolvedValue(REFUSED);
    expect(await setJournalLock({}, form({ password: "faux", lock: "add" }))).toEqual(REFUSED);
    expect(mocks.preparePasskey).not.toHaveBeenCalled();
  });

  it.each([
    ["on", true],
    ["off", false],
  ])("verrou %s : change le réglage de son compte et referme", async (lock, journal_lock) => {
    expect(await setJournalLock({}, form({ password: "secret", lock }))).toEqual({
      done: true,
      passkey: journal_lock ? OPTIONS : undefined,
    });
    expect(mocks.forgetPasskeys).toHaveBeenCalledTimes(journal_lock ? 0 : 1);
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith(
      "profiles",
      { journal_lock },
      "id",
      "alice",
    );
    expect(mocks.closeJournalHere).toHaveBeenCalledOnce();
  });

  it("ne change rien sans le bon mot de passe", async () => {
    mocks.reauthenticate.mockResolvedValue(REFUSED);
    expect(await setJournalLock({}, form({ password: "faux", lock: "off" }))).toEqual(REFUSED);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.closeJournalHere).not.toHaveBeenCalled();
  });
});
