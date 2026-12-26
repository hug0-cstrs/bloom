import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import illustrations from "@/lib/illustrations.json";
import { deleteUniverse, saveUniverse, setUniverseItems } from "../actions";
import { ACCENTS, PICTURES, toAccent, toPicture, universeDetail } from "../look";
import { getUniverse, getUniverses } from "../queries";
import type { SaveUniverseSchema } from "../schemas";
import type { z } from "zod";

type UniverseInput = z.input<typeof SaveUniverseSchema>;

type Call = { method: string; args: unknown[] };
type Answer = { data?: unknown; error: object | null };

const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  refresh: vi.fn(),
  queries: [] as Call[][],
  answers: [] as Answer[],
  rpc: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
const client = vi.hoisted(() => ({
  /** Note chaque appel, et répond à chaque requête avec la réponse suivante. */
  from(table: string) {
    const calls: Call[] = [{ method: "from", args: [table] }];
    mocks.queries.push(calls);
    const query: object = new Proxy(
      {},
      {
        get: (_, method: string) => {
          if (method === "then") {
            const answer = mocks.answers.shift() ?? { data: null, error: null };
            return (resolve: (value: Answer) => void) => resolve(answer);
          }
          return (...args: unknown[]) => (calls.push({ method, args }), query);
        },
      },
    );
    return query;
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getClaims: mocks.claims },
    from: client.from,
    rpc: mocks.rpc,
  }),
}));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ supabase: client, userId: "user-1" }),
}));

const ID = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const ROUTINE = "7a1b2c3d-4e5f-4a6b-9c8d-0e1f2a3b4c5d";
const HABIT = "9c8d7e6f-5a4b-4c3d-8e2f-1a0b9c8d7e6f";
const UNIVERSE: UniverseInput = {
  id: null,
  name: " Dimanche ",
  tagline: "  ",
  accent: "gold",
  illustration: "inspiration-tasse",
  keepCover: true,
};
const ROW = {
  name: "Dimanche",
  tagline: null,
  accent: "gold",
  illustration: "inspiration-tasse",
};
const argsOf = (method: string) =>
  mocks.queries.flat().flatMap((call) => (call.method === method ? [call.args] : []));

beforeEach(() => {
  mocks.queries.length = 0;
  mocks.answers.length = 0;
  mocks.refresh.mockClear();
  mocks.rpc.mockReset().mockResolvedValue({ error: null });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.claims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
});

describe("saveUniverse", () => {
  it("range un nouvel univers après les autres", async () => {
    mocks.answers.push({ data: { position: 4 }, error: null }, { error: null });
    expect(await saveUniverse(UNIVERSE)).toEqual({ ok: true, data: undefined });
    expect(argsOf("insert")).toEqual([[{ ...ROW, user_id: "user-1", position: 5 }]]);
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("modifie seulement un univers du compte", async () => {
    mocks.answers.push({ data: { id: ID }, error: null });
    expect(await saveUniverse({ ...UNIVERSE, id: ID, tagline: " Doux " })).toMatchObject({
      ok: true,
    });
    expect(argsOf("update")).toEqual([[{ ...ROW, tagline: "Doux" }]]);
    expect(argsOf("eq")).toEqual([
      ["id", ID],
      ["user_id", "user-1"],
    ]);
  });

  it("rend sa place à l'aquarelle quand elle est choisie", async () => {
    mocks.answers.push({ data: { id: ID }, error: null });
    await saveUniverse({ ...UNIVERSE, id: ID, keepCover: false });
    expect(argsOf("update")).toEqual([[{ ...ROW, cover_id: null }]]);
  });

  it("dit quand l'univers a disparu ou quand il y en a trop", async () => {
    mocks.answers.push({ data: null, error: null });
    expect(await saveUniverse({ ...UNIVERSE, id: ID })).toEqual({
      ok: false,
      error: "Cet univers n'existe plus.",
    });
    mocks.answers.push({ data: null, error: null }, { error: { code: "54000" } });
    expect(await saveUniverse(UNIVERSE)).toEqual({
      ok: false,
      error: "Tu as déjà 20 univers. Supprimes-en un pour en créer un autre.",
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it.each([
    ["nom vide", { name: "  " }],
    ["nom trop long", { name: "a".repeat(41) }],
    ["phrase trop longue", { tagline: "a".repeat(81) }],
    ["couleur inconnue", { accent: "#ff0000" }],
    ["image inconnue", { illustration: "../secret" }],
  ])("refuse : %s", async (_, change) => {
    const result = await saveUniverse({ ...UNIVERSE, ...change } as UniverseInput);
    expect(result.ok).toBe(false);
    expect(mocks.queries).toEqual([]);
  });

  it("n'écrit rien sans session", async () => {
    mocks.claims.mockResolvedValue({ data: null });
    expect((await saveUniverse(UNIVERSE)).ok).toBe(false);
    expect((await deleteUniverse({ id: ID })).ok).toBe(false);
    expect(mocks.queries).toEqual([]);
  });
});

it("deleteUniverse ne vise qu'un univers du compte", async () => {
  mocks.answers.push({ data: { id: ID }, error: null }, { data: null, error: null });
  expect((await deleteUniverse({ id: ID })).ok).toBe(true);
  expect(argsOf("from")).toEqual([["universes"]]);
  expect(argsOf("eq")).toEqual([
    ["id", ID],
    ["user_id", "user-1"],
  ]);
  expect(await deleteUniverse({ id: ID })).toEqual({
    ok: false,
    error: "Cet univers n'existe plus.",
  });
  // L'écran ouvert est celui de l'univers : le rafraîchir le montrerait « introuvable ».
  expect(mocks.refresh).not.toHaveBeenCalled();
});

describe("setUniverseItems", () => {
  const items = { id: ID, routines: [ROUTINE], habits: [HABIT] };

  it("remplace tout le contenu en une fois", async () => {
    expect((await setUniverseItems(items)).ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("set_universe_items", {
      p_universe_id: ID,
      p_routine_ids: [ROUTINE],
      p_habit_ids: [HABIT],
    });
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect((await setUniverseItems({ id: ID, routines: [], habits: [] })).ok).toBe(true);
  });

  it("dit quand l'univers a disparu", async () => {
    mocks.rpc.mockResolvedValue({ error: { code: "P0002" } });
    expect(await setUniverseItems(items)).toEqual({
      ok: false,
      error: "Cet univers n'existe plus.",
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("n'écrit rien sans session ni avec un identifiant invalide", async () => {
    expect((await setUniverseItems({ ...items, habits: ["lecture"] })).ok).toBe(false);
    mocks.claims.mockResolvedValue({ data: null });
    expect((await setUniverseItems(items)).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe("getUniverse", () => {
  it("lit un univers du compte et ce qu'il rassemble", async () => {
    mocks.answers.push({
      data: {
        ...ROW,
        id: ID,
        cover_id: HABIT,
        universe_items: [
          { routine_id: ROUTINE, habit_id: null },
          { routine_id: null, habit_id: HABIT },
        ],
      },
      error: null,
    });
    expect(await getUniverse(ID)).toEqual({
      universe: { ...ROW, id: ID, tagline: "", cover: HABIT },
      routineIds: [ROUTINE],
      habitIds: [HABIT],
    });
    expect(argsOf("eq")).toEqual([
      ["id", ID],
      ["user_id", "user-1"],
    ]);
  });

  it("répond null s'il n'existe pas, sans requête pour une adresse invalide", async () => {
    expect(await getUniverse(ID)).toBeNull();
    mocks.queries.length = 0;
    expect(await getUniverse("magie")).toBeNull();
    expect(mocks.queries).toEqual([]);
  });
});

it("getUniverses compte ce qui est rangé et garde les trois dernières images", async () => {
  mocks.answers.push({
    data: [
      {
        ...ROW,
        id: ID,
        accent: "turquoise",
        illustration: "aquarelle-retirée",
        cover_id: null,
        universe_items: [
          { routine_id: "r1", habits: null },
          { routine_id: "r2", habits: null },
          { routine_id: null, habits: { archived_at: null } },
          { routine_id: null, habits: { archived_at: "2026-12-01T08:00:00Z" } },
          ...[3, 1, 4, 2].map((day) => ({
            routine_id: null,
            habits: null,
            inspiration_id: `image-${day}`,
            inspirations: { width: 1200, created_at: `2026-12-0${day}T08:00:00Z` },
          })),
          {
            routine_id: null,
            habits: null,
            inspiration_id: "citation",
            inspirations: { width: null, created_at: "2026-12-09T08:00:00Z" },
          },
        ],
      },
    ],
    error: null,
  });
  expect(await getUniverses()).toEqual([
    {
      id: ID,
      name: "Dimanche",
      tagline: "",
      accent: "lavender",
      illustration: "jardin-fleurs",
      cover: null,
      routines: 2,
      habits: 1,
      inspirations: 5,
      latest: ["image-4", "image-3", "image-2"],
    },
  ]);
});

describe("apparence", () => {
  it("chaque aquarelle proposée a sa version de nuit", () => {
    for (const { name } of PICTURES) expect(illustrations).toHaveProperty(`${name}-nuit`);
  });

  it("les univers de départ n'utilisent que des choix proposés", () => {
    const migration = readFileSync("supabase/migrations/20261226100000_universes.sql", "utf8");
    const worlds = [
      ...migration.matchAll(/^\s+\('[^']+', '[^']+', '([a-z]+)', '([a-z-]+)', \d, /gm),
    ];
    // Une fois pour les nouveaux comptes, une fois pour les comptes existants.
    expect(worlds).toHaveLength(10);
    for (const [, accent = "", picture = ""] of worlds) {
      expect(ACCENTS).toHaveProperty(accent);
      expect(toAccent(accent)).toBe(accent);
      expect(toPicture(picture)).toBe(picture);
    }
    const lines = worlds.map(([line]) => line.trim());
    expect(lines.slice(5)).toEqual(lines.slice(0, 5));
  });

  it.each([
    [0, 0, 0, "À composer"],
    [1, 0, 0, "1\u00a0routine"],
    [0, 2, 1, "2\u00a0habitudes · 1\u00a0inspiration"],
    [3, 0, 12, "3\u00a0routines · 12\u00a0inspirations"],
  ])("%i routines, %i habitudes, %i inspirations : « %s »", (routines, habits, images, text) => {
    expect(universeDetail(routines, habits, images)).toBe(text);
  });
});
