import { beforeEach, expect, it, vi } from "vitest";
import { isActive } from "@/lib/navigation";
import { toThemeId } from "@/lib/themes";
import { syncTheme, updateTheme } from "../actions";

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  update: vi.fn(),
  where: vi.fn(),
  row: vi.fn(),
  setCookie: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => ({ set: mocks.setCookie }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: mocks.claims },
    from: () => {
      const query = {
        select: () => query,
        eq: (...filter: unknown[]) => (mocks.where(...filter), query),
        single: mocks.row,
      };
      return { ...query, update: (values: unknown) => (mocks.update(values), query) };
    },
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
  mocks.row.mockResolvedValue({
    data: { theme: "nuit-etoilee", auto_night: false, timezone: "Europe/Paris" },
    error: null,
  });
});

it("enregistre le thème dans le profil, puis sur l'appareil", async () => {
  expect((await updateTheme({ theme: "nuit-etoilee" })).ok).toBe(true);
  expect(mocks.update).toHaveBeenCalledWith({ theme: "nuit-etoilee" });
  expect(mocks.where).toHaveBeenCalledWith("id", "user-1");
  expect(mocks.setCookie).toHaveBeenCalledWith(
    "bloom-theme",
    "nuit-etoilee",
    expect.objectContaining({ httpOnly: true, sameSite: "lax" }),
  );
});

it("n'envoie que le réglage touché, et copie tout le choix sur l'appareil", async () => {
  mocks.row.mockResolvedValue({
    data: { theme: "jardin-enchante", auto_night: true, timezone: "Asia/Tokyo" },
    error: null,
  });
  expect((await updateTheme({ autoNight: true })).ok).toBe(true);
  expect(mocks.update).toHaveBeenCalledWith({ auto_night: true });
  expect(mocks.setCookie.mock.lastCall?.[1]).toBe("jardin-enchante|Asia/Tokyo");
});

it("recopie un choix fait ailleurs, sans rien écrire dans le profil", async () => {
  expect((await syncTheme({})).ok).toBe(true);
  expect(mocks.update).not.toHaveBeenCalled();
  expect(mocks.where).toHaveBeenCalledWith("id", "user-1");
  expect(mocks.setCookie.mock.lastCall?.[1]).toBe("nuit-etoilee");
});

it("ne touche pas à l'appareil sans session ou si la base refuse", async () => {
  mocks.row.mockResolvedValue({ data: null, error: new Error("refused") });
  expect((await updateTheme({ theme: "nuit-etoilee" })).ok).toBe(false);
  mocks.claims.mockResolvedValue({ data: null });
  expect((await updateTheme({ theme: "nuit-etoilee" })).ok).toBe(false);
  expect(mocks.setCookie).not.toHaveBeenCalled();
});

it("refuse un thème inconnu", async () => {
  // @ts-expect-error valeur hors de la liste, comme dans une requête forgée
  expect((await updateTheme({ theme: "autre" })).ok).toBe(false);
  expect(mocks.update).not.toHaveBeenCalled();
  expect(toThemeId('"><script>')).toBe("clair-de-lune");
});

it("repère la section active, sous-pages comprises", () => {
  expect(isActive("/", "/")).toBe(true);
  expect(isActive("/", "/journal")).toBe(false);
  expect(isActive("/journal", "/journal/nouvelle")).toBe(true);
  expect(isActive("/journal", "/journaux")).toBe(false);
});
