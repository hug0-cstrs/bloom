import { beforeEach, describe, expect, it, vi } from "vitest";
import { openJournal, setJournalLock } from "../lock-actions";

const mocks = vi.hoisted(() => ({
  reauthenticate: vi.fn(),
  openJournalHere: vi.fn(),
  closeJournalHere: vi.fn(),
  update: vi.fn(),
  signOut: vi.fn(),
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
  it.each([
    ["on", true],
    ["off", false],
  ])("verrou %s : change le réglage de son compte et referme", async (lock, journal_lock) => {
    expect(await setJournalLock({}, form({ password: "secret", lock }))).toEqual({ done: true });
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
