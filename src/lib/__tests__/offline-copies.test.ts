import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const source = readFileSync("public/sw.js", "utf8");
const ORIGIN = "https://bloom.example";
const COPIES = ["bloom-copy-1:/", "bloom-copy-1:/maison/courses"];

type Asked = Request | string;
const pathOf = (asked: Asked) =>
  new URL(typeof asked === "string" ? asked : asked.url, ORIGIN).pathname;

/** `caches`, réduit à ce que `sw.js` utilise. */
function fakeCaches(load: (path: string) => Promise<Response>) {
  const stores = new Map<string, Map<string, Response>>();
  const open = async (name: string) => {
    const store = stores.get(name) ?? new Map<string, Response>();
    stores.set(name, store);
    return {
      keys: async () => [...store.keys()].map((path) => ({ url: ORIGIN + path })),
      match: async (asked: Asked) => store.get(pathOf(asked))?.clone(),
      put: async (asked: Asked, response: Response) => void store.set(pathOf(asked), response),
      delete: async (asked: Asked) => store.delete(pathOf(asked)),
      addAll: async (paths: string[]) => {
        const loaded = await Promise.all(paths.map(load));
        paths.forEach((path, index) => store.set(path, loaded[index]!));
      },
    };
  };
  return {
    stores,
    open,
    has: async (name: string) => stores.has(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (asked: Asked) =>
      [...stores.values()]
        .find((store) => store.has(pathOf(asked)))
        ?.get(pathOf(asked))
        ?.clone(),
  };
}

const page = (body: string, script = "a") =>
  new Response(
    `<!DOCTYPE html><html><head></head><body>${body}<script src="/_next/static/chunks/${script}.js"></script></body></html>`,
    {
      headers: {
        "content-type": "text/html",
        "content-security-policy": "script-src 'nonce-1'",
        vary: "rsc",
      },
    },
  );
const LOGGED_OUT = { type: "opaqueredirect", ok: false } as Response;

/** Le vrai `sw.js`, avec un réseau et des caches de test. */
function load() {
  const network = vi.fn(async (path: string): Promise<Response> => page(`contenu de ${path}`));
  const reach = async (asked: Asked) => {
    const path = pathOf(asked);
    if (path === "/offline") return page("en pause");
    if (path.startsWith("/_next/static/")) {
      if (!online.value) throw new TypeError("Failed to fetch");
      return new Response(path, { headers: { "cache-control": "public, immutable" } });
    }
    if (!online.value) throw new TypeError("Failed to fetch");
    return network(path);
  };
  const online = { value: true };
  const caches = fakeCaches(reach);
  const listeners: Record<string, (event: object) => void> = {};
  const self = {
    addEventListener: (type: string, listener: (event: object) => void) =>
      (listeners[type] = listener),
    location: { origin: ORIGIN },
    clients: { claim: async () => undefined },
    registration: {},
    skipWaiting: () => undefined,
  };
  new Function("self", "caches", "fetch", source)(self, caches, reach);

  const run = (type: string, event: object = {}) => {
    let pending: Promise<unknown> = Promise.resolve();
    const keep = (promise: Promise<unknown>) => (pending = promise);
    listeners[type]!({ ...event, waitUntil: keep, respondWith: keep });
    return pending;
  };
  const say = (data: unknown) => run("message", { data });
  const settle = async (pending: Promise<unknown>) => {
    await vi.advanceTimersByTimeAsync(10_000);
    return pending;
  };
  const visit = (path: string, method = "GET") =>
    run("fetch", { request: { url: ORIGIN + path, method, mode: "navigate" } });
  const read = async (path: string, method?: string) =>
    (await ((await settle(visit(path, method))) as Response).text()) as string;
  return { caches, network, online, run, say, settle, visit, read };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-27T07:12:00Z"));
});

describe("copies lisibles sans connexion", () => {
  it("ouvre Aujourd'hui et les courses sans réseau, avec leur date et leur CSP", async () => {
    const sw = load();
    await sw.run("install");
    await sw.settle(sw.say("save-copies"));
    sw.online.value = false;
    const copy = (await sw.settle(sw.visit("/"))) as Response;
    expect(copy.headers.get("content-security-policy")).toBe("script-src 'nonce-1'");
    const html = await copy.text();
    expect(html).toContain("contenu de /<");
    expect(html).toMatch(/<head><meta name="bloom-copy" content="17\d{11}"\/>/);
    expect(await sw.read("/maison/courses")).toContain("contenu de /maison/courses");
    expect(await sw.read("/journal")).toContain("en pause");
    // Un formulaire envoyé n'est pas une lecture.
    expect(await sw.read("/", "POST")).toContain("en pause");
    const script = await sw.run("fetch", {
      request: { url: `${ORIGIN}/_next/static/chunks/a.js`, mode: "no-cors" },
    });
    expect(await (script as Response).text()).toBe("/_next/static/chunks/a.js");
  });

  it("préfère le réseau, sauf s'il est trop lent", async () => {
    const sw = load();
    await sw.settle(sw.say("save-copies"));
    sw.network.mockResolvedValueOnce(page("tout frais"));
    expect(await sw.read("/")).toContain("tout frais");
    sw.network.mockReturnValueOnce(new Promise(() => undefined));
    expect(await sw.read("/")).toContain("bloom-copy");
  });

  it("regroupe les gestes rapprochés, et retire les fichiers devenus inutiles", async () => {
    const sw = load();
    await sw.settle(sw.say("save-copies"));
    expect(sw.network).toHaveBeenCalledTimes(2);
    sw.network.mockImplementation(async () => page("plus récent", "b"));
    void sw.say("save-copies");
    void sw.say("save-copies");
    await sw.settle(sw.say("save-copies"));
    expect(sw.network).toHaveBeenCalledTimes(4);
    const kept = sw.caches.stores.get(COPIES[0]!)!;
    expect([...kept.keys()].sort()).toEqual(["/", "/_next/static/chunks/b.js"]);
  });

  it("garde la copie précédente quand la page échoue ou arrive tronquée", async () => {
    const sw = load();
    await sw.settle(sw.say("save-copies"));
    sw.network.mockResolvedValueOnce(new Response("erreur", { status: 500 }));
    sw.network.mockResolvedValueOnce(new Response("<html><head></head>tronquée"));
    await sw.settle(sw.say("save-copies"));
    sw.online.value = false;
    expect(await sw.read("/")).toContain("contenu de /");
    expect(await sw.read("/maison/courses")).toContain("contenu de /maison/courses");
  });

  it("efface tout quand la session est finie", async () => {
    const sw = load();
    await sw.settle(sw.say("save-copies"));
    expect(await sw.caches.keys()).toEqual(COPIES);
    sw.network.mockResolvedValue(LOGGED_OUT);
    await sw.settle(sw.say("save-copies"));
    expect(await sw.caches.keys()).toEqual([]);
  });

  it("une copie commencée avant la déconnexion ne revient pas après", async () => {
    const sw = load();
    let answer: (response: Response) => void = () => undefined;
    sw.network.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    sw.network.mockResolvedValue(LOGGED_OUT);
    const saving = sw.say("save-copies");
    await vi.advanceTimersByTimeAsync(3_000);
    await sw.say("forget-copies");
    answer(page("données de l'ancien compte"));
    await sw.settle(saving);
    expect(await sw.caches.keys()).toEqual([]);
  });

  it("une mise à jour garde les copies et retire les anciens caches", async () => {
    const sw = load();
    await sw.settle(sw.say("save-copies"));
    await sw.caches.open("bloom-v3");
    await sw.caches.open("bloom-copy-0:/");
    await sw.run("activate");
    expect(await sw.caches.keys()).toEqual(COPIES);
  });

  it("ignore les messages inconnus et ne laisse pas choisir la page copiée", async () => {
    const sw = load();
    await sw.settle(sw.say({ type: "save-copies", path: "/journal" }));
    await sw.settle(sw.say("save-copies:/journal"));
    expect(sw.network).not.toHaveBeenCalled();
  });
});
