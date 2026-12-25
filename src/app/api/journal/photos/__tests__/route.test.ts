// @vitest-environment node
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  claims: null as { sub: string } | null,
  allowed: true,
  readable: true,
  /** Ligne trouvée par une lecture (page ou photo). */
  found: null as object | null,
  insertError: null as object | null,
  uploadError: null as object | null,
  inserted: [] as object[],
  uploaded: [] as { path: string; bytes: Uint8Array; options: object }[],
  downloaded: [] as string[],
  filters: [] as [string, unknown][],
}));
vi.mock("@/features/journal/lock", () => ({ isJournalReadable: async () => mocks.readable }));
vi.mock("@/lib/rate-limit", () => ({ allowAttempt: async () => mocks.allowed }));
vi.mock("@/lib/supabase/server", () => {
  const query = {
    select: () => query,
    eq: (column: string, value: unknown) => (mocks.filters.push([column, value]), query),
    maybeSingle: async () => ({ data: mocks.found, error: null }),
    insert: async (row: object) => (mocks.inserted.push(row), { error: mocks.insertError }),
  };
  const files = {
    upload: async (path: string, bytes: Uint8Array, options: object) => {
      mocks.uploaded.push({ path, bytes, options });
      return { error: mocks.uploadError };
    },
    download: async (path: string) => {
      mocks.downloaded.push(path);
      return { data: new Blob(["image"]), error: null };
    },
  };
  return {
    createClient: async () => ({
      auth: { getClaims: async () => ({ data: mocks.claims && { claims: mocks.claims } }) },
      from: () => query,
      storage: { from: () => files },
    }),
  };
});

const { POST } = await import("../route");
const { GET } = await import("../[id]/route");

const USER = "11111111-1111-4111-8111-111111111111";
const ENTRY = "3f0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f60";
const ID = "9a0e2c1a-9b7d-4c5e-8f6a-1b2c3d4e5f61";

/** Plus petit JPEG accepté par la route, avec une position GPS. */
function jpeg(width: number, height: number): Blob {
  const exif = [...new TextEncoder().encode("Exif\0\0GPS")];
  return new Blob([
    Uint8Array.from([
      ...[0xff, 0xd8, 0xff, 0xe1, 0, exif.length + 2, ...exif],
      ...[0xff, 0xc0, 0, 8, 8, height >> 8, height & 0xff, width >> 8, width & 0xff, 1],
      ...[0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9],
    ]),
  ]);
}

function send(change: Record<string, string | Blob | null> = {}, headers?: HeadersInit) {
  const form = new FormData();
  const values = { id: ID, entry: ENTRY, photo: jpeg(1600, 1200), thumb: jpeg(480, 360) };
  for (const [name, value] of Object.entries({ ...values, ...change })) {
    if (value !== null) form.set(name, value);
  }
  return POST(
    new Request("https://bloom.example/api/journal/photos", {
      method: "POST",
      body: form,
      headers,
    }),
  );
}

const read = (id = ID, search = "", headers?: HeadersInit) =>
  GET(new NextRequest(`https://bloom.example/api/journal/photos/${id}${search}`, { headers }), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  Object.assign(mocks, {
    claims: { sub: USER },
    allowed: true,
    found: { id: ENTRY },
    insertError: null,
    uploadError: null,
    inserted: [],
    uploaded: [],
    downloaded: [],
    filters: [],
  });
});

describe("POST /api/journal/photos", () => {
  it("range la photo et sa vignette dans le dossier du compte, sans métadonnées", async () => {
    expect((await send()).status).toBe(200);
    expect(mocks.uploaded.map(({ path }) => path)).toEqual([
      `${USER}/${ID}.jpg`,
      `${USER}/${ID}-s.jpg`,
    ]);
    for (const { bytes, options } of mocks.uploaded) {
      expect(Buffer.from(bytes).includes("Exif")).toBe(false);
      expect(options).toEqual({ contentType: "image/jpeg" });
    }
    expect(mocks.filters).toContainEqual(["user_id", USER]);
    expect(mocks.inserted).toEqual([
      { id: ID, entry_id: ENTRY, user_id: USER, width: 1600, height: 1200 },
    ]);
  });

  it("accepte le même envoi rejoué", async () => {
    mocks.uploadError = { statusCode: "409" };
    mocks.insertError = { code: "23505" };
    expect((await send()).status).toBe(200);
  });

  it("refuse sans session, au-delà de la limite ou trop lourd, sans rien ranger", async () => {
    mocks.claims = null;
    expect((await send()).status).toBe(401);
    mocks.claims = { sub: USER };
    expect((await send({}, { "content-length": String(4 * 1024 * 1024) })).status).toBe(413);
    mocks.allowed = false;
    expect((await send()).status).toBe(429);
    expect(mocks.uploaded).toEqual([]);
  });

  it.each([
    ["un faux JPEG", { photo: new Blob(["<script>"], { type: "image/jpeg" }) }],
    ["un texte à la place du fichier", { photo: "photo" }],
    ["une photo trop grande", { photo: jpeg(1601, 100) }],
    ["une vignette trop grande", { thumb: jpeg(481, 100) }],
    ["une photo sans vignette", { thumb: null }],
    ["un identifiant invalide", { id: "../autre" }],
    [
      "la photo d'origine, jamais réduite",
      { photo: new Blob([readFileSync("e2e/fixtures/photo-gps.jpg")]) },
    ],
  ])("refuse %s", async (_, change) => {
    expect((await send(change)).status).toBe(400);
    expect(mocks.uploaded).toEqual([]);
    expect(mocks.inserted).toEqual([]);
  });

  it("ne range rien pour la page d'un autre compte", async () => {
    mocks.found = null;
    const response = await send();
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Cette page n'existe plus." });
    expect(mocks.uploaded).toEqual([]);
  });

  it.each([
    ["page", "Cette page a déjà ses 6 photos."],
    ["account", "Ton journal a atteint 1 000 photos. Retires-en une pour continuer."],
  ])("explique la limite (%s)", async (hint, error) => {
    mocks.insertError = { code: "54000", hint };
    const response = await send();
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error });
  });

  it("n'attache pas une photo dont le fichier manque", async () => {
    mocks.uploadError = { statusCode: "500" };
    expect((await send()).status).toBe(500);
    expect(mocks.inserted).toEqual([]);
  });
});

describe("GET /api/journal/photos/[id]", () => {
  it("rend la photo du compte, à redemander à chaque fois", async () => {
    const response = await read();
    expect(response.status).toBe(200);
    expect(mocks.downloaded).toEqual([`${USER}/${ID}.jpg`]);
    expect(mocks.filters).toContainEqual(["user_id", USER]);
    expect(Object.fromEntries(response.headers)).toMatchObject({
      "content-type": "image/jpeg",
      "cache-control": "private, no-cache",
      "x-content-type-options": "nosniff",
    });
  });

  it("journal fermé, ne rend rien, même une photo déjà connue de l'appareil", async () => {
    const headers = { "if-none-match": (await read()).headers.get("etag")! };
    mocks.downloaded = [];
    mocks.readable = false;
    expect((await read(ID, "", headers)).status).toBe(423);
    expect((await read()).status).toBe(423);
    expect(mocks.downloaded).toEqual([]);
    mocks.readable = true;
  });

  it("rend la vignette", async () => {
    await read(ID, "?taille=vignette");
    expect(mocks.downloaded).toEqual([`${USER}/${ID}-s.jpg`]);
  });

  it("ne renvoie pas une photo déjà connue de l'appareil, après avoir vérifié le compte", async () => {
    const headers = { "if-none-match": (await read()).headers.get("etag")! };
    mocks.downloaded = [];
    expect((await read(ID, "", headers)).status).toBe(304);
    // La vignette est un autre fichier.
    expect((await read(ID, "?taille=vignette", headers)).status).toBe(200);
    mocks.downloaded = [];
    mocks.found = null;
    expect((await read(ID, "", headers)).status).toBe(404);
    mocks.claims = null;
    expect((await read(ID, "", headers)).status).toBe(401);
    expect(mocks.downloaded).toEqual([]);
  });

  it("refuse un identifiant qui n'en est pas un", async () => {
    expect((await read("..%2Fautre")).status).toBe(404);
    expect(mocks.filters).toEqual([]);
  });
});
