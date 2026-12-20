// @vitest-environment node
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getJson } from "../get-json";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("node:https", () => ({ get, default: { get } }));

const URL_ = new URL("https://service.example/?name=Lyon");

function answer(statusCode: number, body: string) {
  get.mockImplementation((_url, _options, onResponse) => {
    onResponse(Object.assign(Readable.from([body]), { statusCode }));
    return new EventEmitter();
  });
}

describe("getJson", () => {
  beforeEach(() => {
    get.mockReset();
  });

  it("lit la réponse, avec un délai de connexion propre à la requête", async () => {
    answer(200, '{"ville":"Lyon"}');
    expect(await getJson(URL_, 8000)).toEqual({ ville: "Lyon" });
    expect(get.mock.calls[0]![1]).toMatchObject({ autoSelectFamilyAttemptTimeout: 4000 });
  });

  it.each([
    [302, "{}"],
    [503, "{}"],
    [200, "<html>"],
  ])("refuse le statut %d avec %s", async (status, body) => {
    answer(status, body);
    await expect(getJson(URL_, 8000)).rejects.toThrow();
  });

  it("transmet une coupure du réseau", async () => {
    get.mockImplementation(() => {
      const request = new EventEmitter();
      queueMicrotask(() => request.emit("error", new Error("ECONNREFUSED")));
      return request;
    });
    await expect(getJson(URL_, 8000)).rejects.toThrow("ECONNREFUSED");
  });
});
