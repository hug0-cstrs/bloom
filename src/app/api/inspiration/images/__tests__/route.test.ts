// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** Ce que ces routes ont en propre ; le reste est vérifié avec les photos du journal. */
const mocks = vi.hoisted(() => ({
  claims: null as { sub: string } | null,
  attempts: [] as [string, number][],
  found: null as object | null,
  insertError: null as object | null,
  tables: [] as string[],
  buckets: [] as string[],
  uploaded: [] as string[],
  downloaded: [] as string[],
  inserted: [] as object[],
  filters: [] as [string, unknown][],
}));
vi.mock("@/lib/rate-limit", () => ({
  allowAttempt: async (key: string, max: number) => (mocks.attempts.push([key, max]), true),
}));
vi.mock("@/lib/supabase/server", () => {
  const filter = (column: string, value: unknown) => (mocks.filters.push([column, value]), query);
  const query = {
    select: () => query,
    eq: filter,
    is: filter,
    maybeSingle: async () => ({ data: mocks.found, error: null }),
    insert: async (row: object) => (mocks.inserted.push(row), { error: mocks.insertError }),
  };
  const files = {
    upload: async (path: string) => (mocks.uploaded.push(path), { error: null }),
    download: async (path: string) => (
      mocks.downloaded.push(path),
      { data: new Blob(["image"]), error: null }
    ),
  };
  return {
    createClient: async () => ({
      auth: { getClaims: async () => ({ data: mocks.claims && { claims: mocks.claims } }) },
      from: (table: string) => (mocks.tables.push(table), query),
      storage: { from: (bucket: string) => (mocks.buckets.push(bucket), files) },
    }),
  };
});

const { POST } = await import("../route");
const { GET } = await import("../[id]/route");

const USER = "11111111-1111-4111-8111-111111111111";
const ID = "9a0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f61";

const jpeg = (width: number, height: number) =>
  new Blob([
    Uint8Array.from([
      ...[0xff, 0xd8],
      ...[0xff, 0xc0, 0, 8, 8, height >> 8, height & 0xff, width >> 8, width & 0xff, 1],
      ...[0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9],
    ]),
  ]);

function send(photo: Blob = jpeg(1200, 1600)) {
  const body = new FormData();
  body.set("id", ID);
  body.set("photo", photo);
  body.set("thumb", jpeg(360, 480));
  return POST(
    new Request("https://bloom.example/api/inspiration/images", { method: "POST", body }),
  );
}

const read = () =>
  GET(new NextRequest(`https://bloom.example/api/inspiration/images/${ID}`), {
    params: Promise.resolve({ id: ID }),
  });

beforeEach(() => {
  Object.assign(mocks, {
    claims: { sub: USER },
    attempts: [],
    found: { id: ID },
    insertError: null,
    tables: [],
    buckets: [],
    uploaded: [],
    downloaded: [],
    inserted: [],
    filters: [],
  });
});

describe("POST /api/inspiration/images", () => {
  it("range l'image dans son propre espace, au nom du compte connecté", async () => {
    expect((await send()).status).toBe(200);
    expect(mocks.uploaded).toEqual([`${USER}/${ID}.jpg`, `${USER}/${ID}-s.jpg`]);
    expect(new Set(mocks.buckets)).toEqual(new Set(["inspirations"]));
    expect(mocks.inserted).toEqual([{ id: ID, user_id: USER, width: 1200, height: 1600 }]);
    expect(mocks.attempts).toEqual([[`inspiration:${USER}`, 120]]);
  });

  it("refuse sans session, et un fichier qui n'est pas une image", async () => {
    const response = await send(new Blob(["<script>"], { type: "image/jpeg" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Cette image n'a pas pu être lue." });
    mocks.claims = null;
    expect((await send()).status).toBe(401);
    expect(mocks.uploaded).toEqual([]);
  });

  it("explique la limite du compte", async () => {
    mocks.insertError = { code: "54000" };
    const response = await send();
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "Tu as déjà 500 inspirations. Supprimes-en une pour continuer.",
    });
  });
});

describe("GET /api/inspiration/images/[id]", () => {
  it("rend l'image du compte, jamais celle d'un autre", async () => {
    expect((await read()).status).toBe(200);
    expect(mocks.downloaded).toEqual([`${USER}/${ID}.jpg`]);
    expect(mocks.tables).toEqual(["inspirations"]);
    expect(mocks.buckets).toEqual(["inspirations"]);
    expect(mocks.filters).toEqual([
      ["id", ID],
      ["user_id", USER],
      ["quote", null],
    ]);
    mocks.found = null;
    expect((await read()).status).toBe(404);
    mocks.claims = null;
    expect((await read()).status).toBe(401);
    expect(mocks.downloaded).toHaveLength(1);
  });
});
