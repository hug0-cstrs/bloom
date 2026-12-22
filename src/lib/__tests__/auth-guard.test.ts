// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { safeNextPath } from "../auth/paths";
import { allowAttemptInMemory, clientIp } from "../rate-limit";
import { updateSession } from "../supabase/proxy";

type CookieWriter = {
  setAll: (cookies: { name: string; value: string; options: object }[], headers: object) => void;
};

const { session } = vi.hoisted(() => ({ session: { signedIn: false } }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, { cookies }: { cookies: CookieWriter }) => ({
    auth: {
      getClaims: async () => {
        cookies.setAll([{ name: "sb-test", value: "refreshed", options: { httpOnly: true } }], {});
        return { data: session.signedIn ? { claims: { sub: "user-1" } } : null };
      },
    },
  }),
}));

const ORIGIN = "https://bloom.test";

function visit(path: string, init?: ConstructorParameters<typeof NextRequest>[1]) {
  return updateSession(new NextRequest(ORIGIN + path, init));
}

beforeEach(() => {
  session.signedIn = false;
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
});

describe("updateSession", () => {
  it.each([
    ["/", "/connexion"],
    ["/planning", "/connexion?suite=%2Fplanning"],
    ["/profil/rappels", "/connexion?suite=%2Fprofil%2Frappels"],
    ["/page-inconnue?jour=1", "/connexion?suite=%2Fpage-inconnue%3Fjour%3D1"],
  ])("sans session, %s mène à la connexion", async (path, expected) => {
    const response = await visit(path);
    expect(response.headers.get("location")).toBe(ORIGIN + expected);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it.each([
    "/connexion",
    "/inscription",
    "/mot-de-passe/nouveau?token=abc",
    "/nouvelle-adresse?token=abc",
    "/au-revoir",
    "/confidentialite?depuis=profil",
    "/offline",
    "/api/push/subscribe",
    "/api/push/test",
    "/api/export",
    "/robots.txt",
    "/api/reminders/health",
  ])("sans session, %s reste accessible", async (path) => {
    expect((await visit(path)).headers.get("location")).toBeNull();
  });

  it("garde les pages de développement fermées hors développement", async () => {
    expect((await visit("/dev/kit")).headers.get("location")).toContain("/connexion");
  });

  it("une requête GET ne contourne pas la garde avec un en-tête d'action", async () => {
    const response = await visit("/planning", { headers: { "next-action": "x" } });
    expect(response.headers.get("location")).toContain("/connexion");
  });

  it("laisse une Server Action répondre elle-même", async () => {
    const response = await visit("/", { method: "POST", headers: { "next-action": "x" } });
    expect(response.headers.get("location")).toBeNull();
  });

  it("connectée, quitte les écrans de connexion et d'inscription", async () => {
    session.signedIn = true;
    expect((await visit("/connexion")).headers.get("location")).toBe(`${ORIGIN}/`);
    expect((await visit("/inscription")).headers.get("location")).toBe(`${ORIGIN}/`);
    expect((await visit("/planning")).headers.get("location")).toBeNull();
    expect((await visit("/mot-de-passe/nouveau")).headers.get("location")).toBeNull();
  });

  it("garde les cookies rafraîchis pendant une redirection", async () => {
    const cookie = (await visit("/")).cookies.get("sb-test");
    expect(cookie).toMatchObject({ value: "refreshed", httpOnly: true });
  });
});

describe("safeNextPath", () => {
  it("rouvre une page de Bloom", () => {
    expect(safeNextPath("/planning?jour=2026-12-20")).toBe("/planning?jour=2026-12-20");
  });

  it.each([
    undefined,
    "",
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/\t/evil.test",
    "/.//evil.test",
    "javascript:alert(1)",
    "planning",
    "/connexion",
  ])("ramène %j à l'accueil", (next) => {
    expect(safeNextPath(next)).toBe("/");
  });
});

describe("allowAttemptInMemory", () => {
  it("bloque au-delà du maximum, puis libère après un quart d'heure", () => {
    expect([0, 1, 2].map((t) => allowAttemptInMemory("a", 2, t))).toEqual([true, true, false]);
    expect(allowAttemptInMemory("b", 2, 2)).toBe(true);
    expect(allowAttemptInMemory("a", 2, 15 * 60 * 1000 + 2)).toBe(true);
  });

  it("identifie le visiteur par la première adresse transmise", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
