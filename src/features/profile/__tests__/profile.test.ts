import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateBirthDate, updateDisplayName, updateTimeZone } from "../actions";
import { remindersSummary, searchTimeZones, statLabel, zoneCity } from "../logic";
import { TimeZoneSchema } from "../schemas";

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  refresh: vi.fn(),
  /** Chaque appel à `from(table).update(values)` : table, valeurs, filtres. */
  updates: [] as { table: string; values: unknown; filters: unknown[][] }[],
  results: [] as { data?: unknown; error: unknown }[],
  setCookie: vi.fn(),
}));

vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: mocks.setCookie }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: mocks.claims },
    from: (table: string) => ({
      update: (values: unknown) => {
        const call = { table, values, filters: [] as unknown[][] };
        mocks.updates.push(call);
        const result = mocks.results.shift() ?? { error: null };
        const chain = {
          eq: (...args: unknown[]) => (call.filters.push(["eq", ...args]), chain),
          neq: (...args: unknown[]) => (call.filters.push(["neq", ...args]), chain),
          select: () => chain,
          single: () => chain,
          then: (resolve: (value: unknown) => void) => resolve(result),
        };
        return chain;
      },
    }),
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
  mocks.updates.length = 0;
  mocks.results.length = 0;
});

describe("updateDisplayName", () => {
  it("enregistre le prénom nettoyé du compte connecté", async () => {
    expect((await updateDisplayName({ displayName: "  Camille " })).ok).toBe(true);
    expect(mocks.updates).toEqual([
      { table: "profiles", values: { display_name: "Camille" }, filters: [["eq", "id", "user-1"]] },
    ]);
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("refuse un prénom vide ou trop long", async () => {
    expect((await updateDisplayName({ displayName: "   " })).ok).toBe(false);
    expect((await updateDisplayName({ displayName: "a".repeat(51) })).ok).toBe(false);
    expect(mocks.updates).toEqual([]);
  });
});

describe("updateBirthDate", () => {
  it("enregistre la date du compte connecté, et l'efface", async () => {
    expect((await updateBirthDate({ birthDate: "1995-08-10" })).ok).toBe(true);
    expect((await updateBirthDate({ birthDate: null })).ok).toBe(true);
    expect(mocks.updates).toEqual(
      ["1995-08-10", null].map((birth_date) => ({
        table: "profiles",
        values: { birth_date },
        filters: [["eq", "id", "user-1"]],
      })),
    );
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });

  it.each(["", "1899-12-31", "1995-02-30", "10/08/1995", "2999-01-01", "infinity"])(
    "refuse « %s » sans rien écrire",
    async (birthDate) => {
      expect((await updateBirthDate({ birthDate })).ok).toBe(false);
      expect(mocks.updates).toEqual([]);
    },
  );

  it("demande une session", async () => {
    mocks.claims.mockResolvedValue({ data: null });
    expect(await updateBirthDate({ birthDate: "1995-08-10" })).toMatchObject({ ok: false });
    expect(mocks.updates).toEqual([]);
  });
});

describe("updateTimeZone", () => {
  it("change le fuseau du profil, puis celui des rappels", async () => {
    expect((await updateTimeZone({ timeZone: "America/Montreal" })).ok).toBe(true);
    expect(mocks.updates).toEqual([
      {
        table: "profiles",
        values: { timezone: "America/Montreal" },
        filters: [["eq", "id", "user-1"]],
      },
      {
        table: "reminders",
        values: { timezone: "America/Montreal" },
        filters: [
          ["eq", "user_id", "user-1"],
          ["neq", "timezone", "America/Montreal"],
        ],
      },
    ]);
  });

  it("refuse un fuseau inconnu sans rien écrire", async () => {
    expect(await updateTimeZone({ timeZone: "Europe/Atlantide" })).toEqual({
      ok: false,
      error: "Ces informations ne sont pas valides. Vérifie-les et réessaie.",
    });
    expect(mocks.updates).toEqual([]);
  });

  it("explique un fuseau que la base ne connaît pas", async () => {
    mocks.results.push({ error: { code: "23514" } });
    expect(await updateTimeZone({ timeZone: "Europe/Paris" })).toEqual({
      ok: false,
      error: "Ce fuseau horaire n'est pas pris en charge.",
    });
    expect(mocks.updates).toHaveLength(1);
  });
});

describe("TimeZoneSchema", () => {
  it.each(["Europe/Paris", "UTC", "America/Port_of_Spain"])("accepte %s", (timeZone) => {
    expect(TimeZoneSchema.safeParse({ timeZone }).success).toBe(true);
  });

  it.each(["europe/paris", "Paris", "", "Europe/Paris/../x"])("refuse « %s »", (timeZone) => {
    expect(TimeZoneSchema.safeParse({ timeZone }).success).toBe(false);
  });
});

describe("logique du profil", () => {
  it("nomme un fuseau par sa ville", () => {
    expect(zoneCity("America/Port_of_Spain")).toBe("Port of Spain");
    expect(zoneCity("UTC")).toBe("UTC");
  });

  it("cherche une ville sans tenir compte des accents ni de la casse", () => {
    const zones = ["Europe/Paris", "America/Montreal", "Asia/Tokyo", "Pacific/Port_Moresby"];
    expect(searchTimeZones(zones, "MONTRÉAL")).toEqual(["America/Montreal"]);
    expect(searchTimeZones(zones, "port mor")).toEqual(["Pacific/Port_Moresby"]);
    // La ville passe avant une région qui contient le texte.
    expect(searchTimeZones(["America/Asuncion", "Asia/Tokyo"], "as")).toEqual([
      "America/Asuncion",
      "Asia/Tokyo",
    ]);
    expect(searchTimeZones(zones, "p")).toEqual([]);
  });

  it("accorde les libellés de « Mon voyage »", () => {
    expect(statLabel("activeDays", 1)).toBe("jour avec Bloom");
    expect(statLabel("activeDays", 0)).toBe("jour avec Bloom");
    expect(statLabel("streak", 18)).toBe("jours de série");
    expect(statLabel("flowers", 214)).toBe("petits gestes");
  });

  it("résume les rappels actifs", () => {
    expect(remindersSummary(0)).toBe("Aucun");
    expect(remindersSummary(1)).toBe("1 actif");
    expect(remindersSummary(4)).toBe("4 actifs");
  });
});
