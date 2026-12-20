import { beforeEach, expect, it, vi } from "vitest";
import { isActive } from "@/lib/navigation";
import { toThemeId } from "@/lib/themes";
import { updateTheme } from "../actions";

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  update: vi.fn(),
  where: vi.fn(),
  setCookie: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => ({ set: mocks.setCookie }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: mocks.claims },
    from: () => ({
      update: (values: unknown) => {
        mocks.update(values);
        return { eq: mocks.where };
      },
    }),
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
  mocks.where.mockResolvedValue({ error: null });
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

it("ne touche pas à l'appareil sans session ou si la base refuse", async () => {
  mocks.where.mockResolvedValue({ error: new Error("refused") });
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
