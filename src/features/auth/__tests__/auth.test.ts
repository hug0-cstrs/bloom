import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  requestPasswordReset,
  resendConfirmation,
  resetPassword,
  confirmEmail,
  confirmEmailChange,
  signIn,
  signOut,
  signUp,
} from "../actions";
import { clearLocalData } from "../local-data";
import { authErrorMessage, MESSAGES, passwordStrength } from "../logic";
import { SignUpSchema } from "../schemas";

const mocks = vi.hoisted(() => ({
  ip: { value: "" },
  cookies: new Map<string, string>(),
  background: [] as (() => Promise<void>)[],
  auth: {
    getClaims: vi.fn(),
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    resend: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    verifyOtp: vi.fn(),
    updateUser: vi.fn(),
  },
  deleteWhere: vi.fn(),
  profile: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": mocks.ip.value }),
  cookies: async () => ({
    get: (name: string) =>
      mocks.cookies.has(name) ? { value: mocks.cookies.get(name) } : undefined,
    set: (name: string, value: string) => mocks.cookies.set(name, value),
    delete: ({ name }: { name: string }) => mocks.cookies.delete(name),
  }),
}));
vi.mock("next/server", () => ({
  after: (task: () => Promise<void>) => mocks.background.push(task),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: mocks.auth,
    rpc: mocks.rpc,
    from: () => ({
      delete: () => ({ eq: mocks.deleteWhere }),
      select: () => ({ maybeSingle: mocks.profile }),
    }),
  }),
}));

const PASSWORD = "Jardin-Secret-2026";
const SIGN_UP = {
  displayName: " Camille ",
  email: "Camille@Exemple.fr ",
  password: PASSWORD,
  confirmation: PASSWORD,
  invitationCode: "bloom abcd efgh jkmn",
  consent: "on",
};

function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries(values).forEach(([name, value]) => data.set(name, value));
  return data;
}

let visitor = 0;
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.ip.value = `10.0.0.${++visitor}`;
  mocks.cookies.clear();
  mocks.background.length = 0;
  mocks.auth.getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
  mocks.auth.signOut.mockResolvedValue({ error: null });
  mocks.deleteWhere.mockResolvedValue({ error: null });
  mocks.profile.mockResolvedValue({
    data: {
      theme: "nuit-etoilee",
      auto_night: true,
      timezone: "Europe/Paris",
      defaults_seeded_at: "2026-01-01",
    },
  });
  mocks.rpc.mockResolvedValue({ data: true, error: null });
});

describe("SignUpSchema", () => {
  it("nettoie le prénom, l'e-mail et le code d'invitation", () => {
    expect(SignUpSchema.parse(SIGN_UP)).toMatchObject({
      displayName: "Camille",
      email: "camille@exemple.fr",
      invitationCode: "BLOOM-ABCD-EFGH-JKMN",
    });
  });

  it.each([
    ["displayName", "  "],
    ["email", "camille@"],
    ["password", "Court-2026"],
    ["password", "sans-majuscule-2026"],
    ["password", "SANS-MINUSCULE-2026"],
    ["password", "Sans-Aucun-Chiffre"],
    ["password", `Aa1${"é".repeat(35)}`],
    ["confirmation", "Autre-Secret-2026"],
    ["invitationCode", "BLOOM-ABCD"],
    ["consent", ""],
  ])("refuse %s = %j", (field, value) => {
    const result = SignUpSchema.safeParse({ ...SIGN_UP, [field]: value });
    expect(result.error?.issues.map((issue) => issue.path[0])).toContain(field);
  });
});

describe("passwordStrength", () => {
  it.each([
    ["", 0],
    ["court", 1],
    ["Aaaaaaaaaaa1", 2],
    ["Jardin2026ab", 2],
    ["Jardin-2026a", 3],
    [PASSWORD, 4],
  ])("%j vaut %i", (password, expected) => {
    expect(passwordStrength(password)).toBe(expected);
  });
});

describe("signIn", () => {
  it("rouvre la page demandée, jamais un autre site", async () => {
    mocks.auth.signInWithPassword.mockResolvedValue({ error: null });
    const values = { email: "a@exemple.fr", password: "x" };
    await expect(signIn({}, form({ ...values, suite: "/planning" }))).rejects.toThrow(
      "redirect:/planning",
    );
    await expect(signIn({}, form({ ...values, suite: "//evil.test" }))).rejects.toThrow(
      /^redirect:\/$/,
    );
  });

  it("pose le thème du compte sur l'appareil", async () => {
    mocks.auth.signInWithPassword.mockResolvedValue({ error: null });
    await expect(signIn({}, form({ email: "a@exemple.fr", password: "x" }))).rejects.toThrow();
    expect(mocks.cookies.get("bloom-theme")).toBe("nuit-etoilee|Europe/Paris");
  });

  it("crée les routines de départ au premier passage seulement", async () => {
    mocks.auth.signInWithPassword.mockResolvedValue({ error: null });
    const attempt = () => signIn({}, form({ email: "a@exemple.fr", password: "x" }));
    await expect(attempt()).rejects.toThrow("redirect:/");
    expect(mocks.rpc).not.toHaveBeenCalled();

    mocks.profile.mockResolvedValue({ data: { theme: "clair-de-lune", defaults_seeded_at: null } });
    await expect(attempt()).rejects.toThrow("redirect:/");
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("seed_defaults");
  });

  it("entre même si les routines de départ n'ont pas pu être créées", async () => {
    mocks.auth.signInWithPassword.mockResolvedValue({ error: null });
    mocks.profile.mockResolvedValue({ data: { theme: "clair-de-lune", defaults_seeded_at: null } });
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "XX000" } });
    await expect(signIn({}, form({ email: "a@exemple.fr", password: "x" }))).rejects.toThrow(
      "redirect:/",
    );
  });

  it("bloque la onzième tentative sur un même compte, sans interroger Supabase", async () => {
    mocks.auth.signInWithPassword.mockResolvedValue({ error: { code: "invalid_credentials" } });
    const attempt = () => signIn({}, form({ email: "a@exemple.fr", password: "x" }));
    for (let i = 0; i < 10; i++) expect(await attempt()).toEqual({ error: MESSAGES.credentials });
    expect(await attempt()).toEqual({ error: MESSAGES.tooMany });
    expect(mocks.auth.signInWithPassword).toHaveBeenCalledTimes(10);
  });
});

describe("signUp", () => {
  it("répond la même chose pour un code refusé et un e-mail déjà inscrit", async () => {
    const refusals = [
      { data: {}, error: { status: 403, message: "invalid_invitation_code" } },
      { data: {}, error: { status: 422, code: "user_already_exists" } },
      { data: { user: { identities: [] } }, error: null },
    ];
    for (const refusal of refusals) {
      mocks.auth.signUp.mockResolvedValueOnce(refusal);
      expect(await signUp({}, form(SIGN_UP))).toEqual({ error: MESSAGES.invitation });
    }
  });

  it("garde l'e-mail à confirmer hors de l'URL", async () => {
    mocks.auth.signUp.mockResolvedValue({ data: { user: { identities: [{}] } }, error: null });
    await expect(signUp({}, form(SIGN_UP))).rejects.toThrow(
      /^redirect:\/inscription\/verification$/,
    );
    expect([...mocks.cookies.values()]).toEqual(["camille@exemple.fr"]);
  });
});

describe("e-mails envoyés", () => {
  it("répond avant l'envoi, et de la même façon s'il échoue", async () => {
    mocks.auth.resetPasswordForEmail.mockResolvedValue({ error: { status: 429 } });
    expect(await requestPasswordReset({}, form({ email: "a@exemple.fr" }))).toEqual({ done: true });
    expect(mocks.auth.resetPasswordForEmail).not.toHaveBeenCalled();
    await mocks.background[0]!();
    expect(mocks.auth.resetPasswordForEmail).toHaveBeenCalledWith("a@exemple.fr");
  });

  it("limite les envois par visiteur", async () => {
    mocks.cookies.set("bloom-pending-email", "a@exemple.fr");
    for (let i = 0; i < 5; i++) expect(await resendConfirmation()).toEqual({ done: true });
    expect(await resendConfirmation()).toEqual({ error: MESSAGES.tooMany });
    expect(mocks.background).toHaveLength(5);
  });
});

describe("resetPassword", () => {
  const values = { token: "t", password: PASSWORD, confirmation: PASSWORD };

  it("ne consomme pas le lien tant que le mot de passe est refusé", async () => {
    const result = await resetPassword({}, form({ ...values, password: "court" }));
    expect(result.fieldErrors).toHaveProperty("password");
    expect(mocks.auth.verifyOtp).not.toHaveBeenCalled();
  });

  it("ferme toutes les sessions après le changement", async () => {
    mocks.auth.verifyOtp.mockResolvedValue({ error: null });
    mocks.auth.updateUser.mockResolvedValue({ error: null });
    expect(await resetPassword({}, form(values))).toEqual({ done: true });
    expect(mocks.auth.signOut).toHaveBeenCalledWith({ scope: "global" });
  });

  it("refuse un lien expiré sans toucher au mot de passe", async () => {
    mocks.auth.verifyOtp.mockResolvedValue({ error: { status: 403, code: "otp_expired" } });
    expect(await resetPassword({}, form(values))).toEqual({ error: MESSAGES.link });
    expect(mocks.auth.updateUser).not.toHaveBeenCalled();
  });
});

describe("signOut", () => {
  it("retire les notifications de l'appareil, puis ferme sa session", async () => {
    expect((await signOut({ pushEndpoint: "https://push.test/1" })).ok).toBe(true);
    expect(mocks.deleteWhere).toHaveBeenCalledWith("endpoint", "https://push.test/1");
    expect(mocks.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("réussit aussi quand la session a expiré", async () => {
    mocks.auth.getClaims.mockResolvedValue({ data: null });
    expect((await signOut({ pushEndpoint: "https://push.test/1" })).ok).toBe(true);
    expect(mocks.deleteWhere).not.toHaveBeenCalled();
  });

  it("vide l'appareil, sauf la page hors ligne", async () => {
    const deleted: string[] = [];
    vi.stubGlobal("caches", {
      keys: async () => ["bloom-v2", "bloom-data-user"],
      delete: async (name: string) => deleted.push(name),
    });
    localStorage.setItem("draft", "secret");
    sessionStorage.setItem("draft", "secret");
    await clearLocalData();
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
    expect(deleted).toEqual(["bloom-data-user"]);
    vi.unstubAllGlobals();
  });
});

describe("authErrorMessage", () => {
  it("ne montre jamais un message technique", () => {
    const message = authErrorMessage({ code: "unexpected_failure", message: "Database error" });
    expect(message).toBe(MESSAGES.unexpected);
  });
});

describe("confirmEmail", () => {
  const values = { token: "a".repeat(56) };

  it("crée les routines de départ du nouveau compte", async () => {
    mocks.auth.verifyOtp.mockResolvedValue({ error: null });
    await expect(confirmEmail({}, form(values))).rejects.toThrow("redirect:/");
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("seed_defaults");
  });

  it("ne crée rien avec un lien refusé", async () => {
    mocks.auth.verifyOtp.mockResolvedValue({ error: { status: 403, code: "otp_expired" } });
    expect(await confirmEmail({}, form(values))).toEqual({ error: MESSAGES.link });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe("confirmEmailChange", () => {
  it("annonce l'étape restante tant que l'autre lien n'est pas ouvert", async () => {
    mocks.auth.verifyOtp.mockResolvedValue({ data: { session: null, user: null }, error: null });
    await expect(confirmEmailChange({}, form({ token: "hash-1" }))).resolves.toEqual({
      done: true,
      waiting: true,
    });
    expect(mocks.auth.verifyOtp).toHaveBeenCalledWith({
      type: "email_change",
      token_hash: "hash-1",
    });
  });

  it("confirme le changement au second lien", async () => {
    mocks.auth.verifyOtp.mockResolvedValue({
      data: { session: { access_token: "t" }, user: { id: "user-1" } },
      error: null,
    });
    await expect(confirmEmailChange({}, form({ token: "hash-2" }))).resolves.toEqual({
      done: true,
      waiting: false,
    });
  });

  it("explique un lien expiré", async () => {
    mocks.auth.verifyOtp.mockResolvedValue({
      data: { session: null, user: null },
      error: { code: "otp_expired", status: 403 },
    });
    await expect(confirmEmailChange({}, form({ token: "vieux" }))).resolves.toEqual({
      error: MESSAGES.link,
    });
  });

  it("refuse un formulaire sans jeton", async () => {
    await expect(confirmEmailChange({}, form({}))).resolves.toEqual({ error: MESSAGES.link });
    expect(mocks.auth.verifyOtp).not.toHaveBeenCalled();
  });
});
