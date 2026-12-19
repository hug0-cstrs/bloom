import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSupabaseEnv } from "../env";
import { getCronSecret, getSupabaseAdminEnv, getVapidDetails } from "../env.server";

const jwt = (role: string) => `header.${btoa(JSON.stringify({ role }))}.signature`;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
});

afterEach(() => vi.unstubAllEnvs());

describe("getSupabaseEnv", () => {
  it("retourne la configuration publique", () => {
    expect(getSupabaseEnv()).toEqual({
      url: "http://127.0.0.1:54321",
      publishableKey: "sb_publishable_test",
    });
  });

  it("accepte une ancienne clé anonyme", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", jwt("anon"));
    expect(getSupabaseEnv().publishableKey).toBe(jwt("anon"));
  });

  it.each([
    ["nouveau format", "sb_secret_test"],
    ["ancien format", jwt("service_role")],
  ])("refuse une clé secrète exposée au navigateur (%s)", (_label, key) => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", key);
    expect(() => getSupabaseEnv()).toThrow("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  });

  it("traite une variable vide comme absente", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(() => getSupabaseEnv()).toThrow("NEXT_PUBLIC_SUPABASE_URL");
  });

  it("refuse une URL qui n'est pas en HTTP", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "javascript:alert(1)");
    expect(() => getSupabaseEnv()).toThrow("NEXT_PUBLIC_SUPABASE_URL");
  });
});

describe("variables serveur", () => {
  it("exige la clé secrète pour l'accès administrateur", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    expect(() => getSupabaseAdminEnv()).toThrow("SUPABASE_SECRET_KEY");
  });

  it("ne révèle jamais une valeur dans l'erreur", () => {
    vi.stubEnv("CRON_SECRET", "trop-court");
    expect(() => getCronSecret()).toThrow(
      /^Invalid or missing environment variables: CRON_SECRET$/,
    );
  });

  it("assemble la configuration Web Push", () => {
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "publique");
    vi.stubEnv("VAPID_PRIVATE_KEY", "privee");
    vi.stubEnv("VAPID_SUBJECT", "mailto:test@example.com");
    expect(getVapidDetails()).toEqual({
      subject: "mailto:test@example.com",
      publicKey: "publique",
      privateKey: "privee",
    });
  });
});
