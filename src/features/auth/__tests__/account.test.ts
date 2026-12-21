import { beforeEach, describe, expect, it, vi } from "vitest";
import { changeEmail, changePassword } from "../account-actions";
import { MESSAGES } from "../logic";
import { ChangePasswordSchema } from "../schemas";

const mocks = vi.hoisted(() => ({
  server: {
    setSession: vi.fn(),
    getClaims: vi.fn(),
    getUser: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn(),
  },
  fresh: {
    signInWithPassword: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn(),
  },
  stateless: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: mocks.server }),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: (...args: unknown[]) => {
    mocks.stateless(...args);
    return { auth: mocks.fresh };
  },
}));
vi.mock("@/lib/env", () => ({
  getSupabaseEnv: () => ({ url: "http://supabase.test", publishableKey: "sb_publishable_test" }),
}));

const CURRENT = "Ancien-Jardin-2025";
const SESSION = { access_token: "neuf", refresh_token: "neuf-refresh" };
const NEXT = "Nouveau-Jardin-2026";

function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries(values).forEach(([name, value]) => data.set(name, value));
  return data;
}

const passwordForm = (overrides: Record<string, string> = {}) =>
  form({ current: CURRENT, password: NEXT, confirmation: NEXT, ...overrides });

let account = 0;
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  // Un compte par test : le compteur d'essais est partagé par tout le fichier.
  const userId = `user-${++account}`;
  mocks.server.getClaims.mockResolvedValue({ data: { claims: { sub: userId } } });
  mocks.server.getUser.mockResolvedValue({
    data: { user: { id: userId, email: "Camille@Exemple.fr" } },
    error: null,
  });
  mocks.server.updateUser.mockResolvedValue({ data: {}, error: null });
  mocks.server.signOut.mockResolvedValue({ error: null });
  mocks.server.setSession.mockResolvedValue({ data: {}, error: null });
  mocks.fresh.signInWithPassword.mockResolvedValue({
    data: { session: SESSION, user: { id: userId } },
    error: null,
  });
  mocks.fresh.updateUser.mockResolvedValue({ data: {}, error: null });
  mocks.fresh.signOut.mockResolvedValue({ error: null });
});

describe("ChangePasswordSchema", () => {
  it("refuse un nouveau mot de passe identique à l'actuel", () => {
    const result = ChangePasswordSchema.safeParse({
      current: NEXT,
      password: NEXT,
      confirmation: NEXT,
    });
    expect(result.error?.issues[0]?.path).toEqual(["password"]);
  });
});

describe("changePassword", () => {
  it("refuse si la session jetable n'est pas celle du même compte", async () => {
    mocks.fresh.signInWithPassword.mockResolvedValue({
      data: { session: SESSION, user: { id: "quelqu-un-d-autre" } },
      error: null,
    });
    await expect(changePassword({}, passwordForm())).resolves.toEqual({
      error: "Ta session a expiré, reconnecte-toi.",
    });
    expect(mocks.fresh.updateUser).not.toHaveBeenCalled();
    expect(mocks.fresh.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("revérifie le mot de passe sur une session jetable, sans cookies", async () => {
    await expect(changePassword({}, passwordForm())).resolves.toEqual({ done: true });

    expect(mocks.stateless).toHaveBeenCalledWith(
      "http://supabase.test",
      "sb_publishable_test",
      expect.objectContaining({
        auth: expect.objectContaining({ persistSession: false, autoRefreshToken: false }),
      }),
    );
    expect(mocks.fresh.signInWithPassword).toHaveBeenCalledWith({
      email: "Camille@Exemple.fr",
      password: CURRENT,
    });
    // La session jetable a moins de 24 h : Supabase n'exige pas de code par e-mail.
    expect(mocks.fresh.updateUser).toHaveBeenCalledWith({
      password: NEXT,
      current_password: CURRENT,
    });
    // Supabase ne garde que la session neuve : l'appareil la reprend, puis ferme les autres.
    expect(mocks.server.setSession).toHaveBeenCalledWith(SESSION);
    expect(mocks.server.signOut).toHaveBeenCalledWith({ scope: "others" });
    expect(mocks.server.setSession.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.server.signOut.mock.invocationCallOrder[0]!,
    );
  });

  it("demande de se reconnecter si la session neuve n'a pas pu être reprise", async () => {
    mocks.server.setSession.mockResolvedValue({ data: {}, error: { code: "x" } });
    await expect(changePassword({}, passwordForm())).resolves.toEqual({
      done: true,
      signedOut: true,
    });
    expect(mocks.server.signOut).not.toHaveBeenCalled();
  });

  it("signale un mot de passe actuel erroné sur son champ, sans rien changer", async () => {
    mocks.fresh.signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: "invalid_credentials", status: 400 },
    });
    await expect(changePassword({}, passwordForm())).resolves.toEqual({
      fieldErrors: { current: "Ce mot de passe n'est pas le bon." },
    });
    expect(mocks.fresh.updateUser).not.toHaveBeenCalled();
    expect(mocks.server.signOut).not.toHaveBeenCalled();
  });

  it("valide le nouveau mot de passe avant tout appel", async () => {
    const result = await changePassword(
      {},
      passwordForm({ password: "court", confirmation: "court" }),
    );
    expect(result.fieldErrors?.password).toBe("Il faut au moins 12 caractères.");
    expect(mocks.fresh.signInWithPassword).not.toHaveBeenCalled();
  });

  it("exige une session", async () => {
    mocks.server.getClaims.mockResolvedValue({ data: null });
    await expect(changePassword({}, passwordForm())).resolves.toEqual({
      error: "Ta session a expiré, reconnecte-toi.",
    });
    expect(mocks.fresh.signInWithPassword).not.toHaveBeenCalled();
  });

  it("freine les essais répétés sur un même compte", async () => {
    mocks.fresh.signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: "invalid_credentials", status: 400 },
    });
    for (let attempt = 0; attempt < 5; attempt++) await changePassword({}, passwordForm());
    await expect(changePassword({}, passwordForm())).resolves.toEqual({
      error: MESSAGES.tooMany,
    });
    expect(mocks.fresh.signInWithPassword).toHaveBeenCalledTimes(5);
  });

  it("ferme la session jetable si Supabase refuse le changement", async () => {
    mocks.fresh.updateUser.mockResolvedValue({
      data: {},
      error: { code: "same_password", status: 422 },
    });
    await expect(changePassword({}, passwordForm())).resolves.toEqual({
      fieldErrors: { password: "Choisis un mot de passe différent de l'actuel." },
    });
    expect(mocks.fresh.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.server.signOut).not.toHaveBeenCalled();
  });
});

describe("changeEmail", () => {
  const emailForm = (email: string, password = CURRENT) => form({ email, password });

  it("demande le changement après avoir revérifié le mot de passe", async () => {
    await expect(changeEmail({}, emailForm(" Nouvelle@Exemple.fr "))).resolves.toEqual({
      done: true,
      email: "nouvelle@exemple.fr",
    });
    expect(mocks.fresh.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(mocks.server.updateUser).toHaveBeenCalledWith({ email: "nouvelle@exemple.fr" });
  });

  it("refuse un mauvais mot de passe sur son champ", async () => {
    mocks.fresh.signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: "invalid_credentials", status: 400 },
    });
    await expect(changeEmail({}, emailForm("nouvelle@exemple.fr"))).resolves.toEqual({
      fieldErrors: { password: "Ce mot de passe n'est pas le bon." },
    });
    expect(mocks.server.updateUser).not.toHaveBeenCalled();
  });

  it("signale l'adresse actuelle", async () => {
    await expect(changeEmail({}, emailForm("camille@exemple.fr"))).resolves.toEqual({
      fieldErrors: { email: "C'est déjà ton adresse." },
    });
    expect(mocks.server.updateUser).not.toHaveBeenCalled();
  });

  it("refuse une adresse déjà prise avec un message neutre", async () => {
    mocks.server.updateUser.mockResolvedValue({
      data: {},
      error: { code: "email_exists", status: 422 },
    });
    await expect(changeEmail({}, emailForm("prise@exemple.fr"))).resolves.toEqual({
      fieldErrors: { email: "Cette adresse ne peut pas être utilisée. Choisis-en une autre." },
    });
  });
});
