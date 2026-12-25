import { beforeEach, expect, it, vi } from "vitest";
import { getDeviceTheme } from "../theme-cookie";

/** Next.js refuse de lire l'horloge pendant le rendu : ici, `new Date()` sans valeur est compté. */
const clock = vi.hoisted(() => {
  const reads = { count: 0 };
  globalThis.Date = new Proxy(Date, {
    construct(target, args, newTarget) {
      if (args.length === 0) reads.count++;
      return Reflect.construct(target, args, newTarget);
    },
  });
  return reads;
});

const request = vi.hoisted(() => ({ cookie: "", time: null as string | null }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: request.cookie }) }),
  headers: async () => ({
    get: (name: string) => (name === "x-request-time" ? request.time : null),
  }),
}));

const at = (instant: string) => String(new Date(instant).getTime());

beforeEach(() => {
  request.cookie = "jardin-enchante|Europe/Paris";
  request.time = at("2026-01-14T22:00:00+01:00");
});

it("envoie la page de nuit, à l'heure de la requête", async () => {
  expect(await getDeviceTheme()).toBe("nuit-etoilee");
  request.time = at("2026-01-14T12:00:00+01:00");
  expect(await getDeviceTheme()).toBe("jardin-enchante");
});

it("ne lit jamais l'horloge pendant le rendu", async () => {
  clock.count = 0;
  expect(await getDeviceTheme()).toBe("nuit-etoilee");
  expect(clock.count).toBe(0);
  new Date();
  expect(clock.count).toBe(1);
});

it("garde le thème choisi sans la nuit automatique, ou sans heure lisible", async () => {
  for (const time of [null, "", "demain"]) {
    request.time = time;
    expect(await getDeviceTheme()).toBe("jardin-enchante");
  }
  request.cookie = "jardin-enchante";
  request.time = at("2026-01-14T22:00:00+01:00");
  expect(await getDeviceTheme()).toBe("jardin-enchante");
});
