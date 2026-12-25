import { beforeEach, expect, it, vi } from "vitest";
import { getDeviceTheme } from "../theme-cookie";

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

it("garde le thème choisi sans la nuit automatique, ou sans heure lisible", async () => {
  for (const time of [null, "", "demain"]) {
    request.time = time;
    expect(await getDeviceTheme()).toBe("jardin-enchante");
  }
  request.cookie = "jardin-enchante";
  request.time = at("2026-01-14T22:00:00+01:00");
  expect(await getDeviceTheme()).toBe("jardin-enchante");
});
