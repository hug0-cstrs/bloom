import { beforeEach, describe, expect, it, vi } from "vitest";
import { MESSAGES } from "@/features/auth/logic";
import { deleteAccount } from "../actions";

const mocks = vi.hoisted(() => ({
  server: { getClaims: vi.fn(), getUser: vi.fn(), signOut: vi.fn() },
  fresh: { signInWithPassword: vi.fn(), signOut: vi.fn() },
  deleteUser: vi.fn(),
  list: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: mocks.server }),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: mocks.fresh }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: { admin: { deleteUser: mocks.deleteUser } },
    storage: { from: () => ({ list: mocks.list, remove: mocks.remove }) },
  }),
}));
vi.mock("@/lib/env", () => ({
  getSupabaseEnv: () => ({ url: "http://supabase.test", publishableKey: "sb_publishable_test" }),
}));

const CURRENT = "Jardin-Etoile-2026";

function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries(values).forEach(([name, value]) => data.set(name, value));
  return data;
}
/** Réussite : l'action redirige vers la page d'adieu (exception de Next.js). */
const FAREWELL = { digest: expect.stringMatching(/^NEXT_REDIRECT;.*;\/au-revoir;/) };

const deleteForm = (overrides: Record<string, string> = {}) =>
  form({ password: CURRENT, confirmation: "SUPPRIMER", ...overrides });

let userId = "";
let account = 0;
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  // Un compte par test : le compteur d'essais est partagé par tout le fichier.
  userId = `user-${++account}`;
  mocks.server.getClaims.mockResolvedValue({ data: { claims: { sub: userId } } });
  mocks.server.getUser.mockResolvedValue({
    data: { user: { id: userId, email: "camille@exemple.fr" } },
    error: null,
  });
  mocks.server.signOut.mockResolvedValue({ error: null });
  mocks.fresh.signInWithPassword.mockResolvedValue({
    data: { session: { access_token: "a", refresh_token: "r" }, user: { id: userId } },
    error: null,
  });
  mocks.fresh.signOut.mockResolvedValue({ error: null });
  mocks.deleteUser.mockResolvedValue({ data: { user: { id: userId } }, error: null });
  mocks.list.mockResolvedValue({ data: [], error: null });
});

describe("deleteAccount", () => {
  it("supprime le compte de la session revérifiée, puis vide les cookies et mène à l'adieu", async () => {
    await expect(deleteAccount({}, deleteForm())).rejects.toMatchObject(FAREWELL);
    expect(mocks.fresh.signInWithPassword).toHaveBeenCalledWith({
      email: "camille@exemple.fr",
      password: CURRENT,
    });
    expect(mocks.deleteUser).toHaveBeenCalledWith(userId);
    expect(mocks.fresh.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.server.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("efface les photos du compte avant le compte lui-même", async () => {
    mocks.list.mockResolvedValueOnce({ data: [{ name: "a.jpg" }, { name: "a-s.jpg" }] });
    mocks.remove.mockResolvedValue({ data: [{}, {}], error: null });
    await expect(deleteAccount({}, deleteForm())).rejects.toMatchObject(FAREWELL);
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith([`${userId}/a.jpg`, `${userId}/a-s.jpg`]);
    expect(mocks.remove.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.deleteUser.mock.invocationCallOrder[0]!,
    );
  });

  it("garde le compte si ses photos n'ont pas pu être effacées", async () => {
    mocks.list.mockResolvedValue({ data: [{ name: "a.jpg" }], error: null });
    mocks.remove.mockResolvedValue({ data: null, error: { status: 500 } });
    await expect(deleteAccount({}, deleteForm())).resolves.toEqual({
      error: MESSAGES.unexpected,
    });
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("ignore un identifiant glissé dans le formulaire", async () => {
    await expect(
      deleteAccount({}, deleteForm({ userId: "victime", id: "victime" })),
    ).rejects.toMatchObject(FAREWELL);
    expect(mocks.deleteUser).toHaveBeenCalledTimes(1);
    expect(mocks.deleteUser).toHaveBeenCalledWith(userId);
  });

  it.each(["supprimer", " Supprimer "])(
    "accepte « %s » (casse et espaces libres)",
    async (word) => {
      await expect(deleteAccount({}, deleteForm({ confirmation: word }))).rejects.toMatchObject(
        FAREWELL,
      );
    },
  );

  it.each(["", "SUPPRIME", "oui"])("refuse le mot « %s » sans rien vérifier", async (word) => {
    const result = await deleteAccount({}, deleteForm({ confirmation: word }));
    expect(result.fieldErrors?.confirmation).toBe("Écris SUPPRIMER pour confirmer.");
    expect(mocks.fresh.signInWithPassword).not.toHaveBeenCalled();
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("refuse un mauvais mot de passe sur son champ", async () => {
    mocks.fresh.signInWithPassword.mockResolvedValue({
      data: { session: null, user: null },
      error: { code: "invalid_credentials", status: 400 },
    });
    await expect(deleteAccount({}, deleteForm())).resolves.toEqual({
      fieldErrors: { password: "Ce mot de passe n'est pas le bon." },
    });
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("refuse sans session", async () => {
    mocks.server.getClaims.mockResolvedValue({ data: null });
    await expect(deleteAccount({}, deleteForm())).resolves.toEqual({
      error: "Ta session a expiré, reconnecte-toi.",
    });
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });

  it("s'arrête après 3 essais par quart d'heure", async () => {
    mocks.fresh.signInWithPassword.mockResolvedValue({
      data: { session: null, user: null },
      error: { code: "invalid_credentials", status: 400 },
    });
    for (let i = 0; i < 3; i++) await deleteAccount({}, deleteForm());
    await expect(deleteAccount({}, deleteForm())).resolves.toEqual({ error: MESSAGES.tooMany });
    expect(mocks.fresh.signInWithPassword).toHaveBeenCalledTimes(3);
  });

  it("répond proprement si la clé secrète manque", async () => {
    mocks.deleteUser.mockRejectedValue(new Error("Invalid or missing environment variables"));
    await expect(deleteAccount({}, deleteForm())).resolves.toEqual({
      error: MESSAGES.unexpected,
    });
    expect(mocks.server.signOut).not.toHaveBeenCalled();
  });

  it("garde la session si Supabase refuse la suppression", async () => {
    mocks.deleteUser.mockResolvedValue({ data: { user: null }, error: { status: 500 } });
    await expect(deleteAccount({}, deleteForm())).resolves.toEqual({
      error: MESSAGES.unexpected,
    });
    expect(mocks.server.signOut).not.toHaveBeenCalled();
  });
});
