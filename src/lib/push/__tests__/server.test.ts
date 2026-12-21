import { WebPushError } from "web-push";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { boundPayload, deliveryReport, mapLimit, sendPush } from "../server";

const { sendNotification } = vi.hoisted(() => ({ sendNotification: vi.fn() }));
vi.mock("web-push", async (importOriginal) => ({
  ...(await importOriginal<typeof import("web-push")>()),
  sendNotification,
}));

const keys = { p256dh: "p", auth: "a" };
const SUB = { endpoint: "https://web.push.apple.com/device", ...keys };
const pushError = (status: number, headers: Record<string, string> = {}) =>
  new WebPushError("Received unexpected response code", status, headers, "", SUB.endpoint);

let sleep: ReturnType<typeof vi.fn<(ms: number) => Promise<void>>>;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "publique");
  vi.stubEnv("VAPID_PRIVATE_KEY", "privee");
  vi.stubEnv("VAPID_SUBJECT", "mailto:test@example.com");
  sleep = vi.fn(async () => undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  sendNotification.mockReset();
});

describe("sendPush", () => {
  it("n'appelle jamais une adresse hors liste, même présente en base", async () => {
    const sub = { endpoint: "https://169.254.169.254/latest", ...keys };
    expect(await sendPush(sub, { title: "Test" }, { sleep })).toBe("gone");
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("envoie un contenu borné, avec un délai de socket", async () => {
    sendNotification.mockResolvedValue({ statusCode: 201 });
    expect(await sendPush(SUB, { title: "Test", url: "https://ailleurs.example" }, { sleep })).toBe(
      "sent",
    );
    const [, body, options] = sendNotification.mock.calls[0]!;
    expect(JSON.parse(body as string)).toEqual({ title: "Test", url: "/" });
    expect(options).toMatchObject({ TTL: 3600, timeout: 10_000 });
  });

  it("retire un abonnement expiré sans réessayer", async () => {
    sendNotification.mockRejectedValue(pushError(410));
    expect(await sendPush(SUB, { title: "Test" }, { sleep })).toBe("gone");
    expect(sendNotification).toHaveBeenCalledOnce();
  });

  it("réessaie une saturation en respectant Retry-After, borné à 10 s", async () => {
    sendNotification
      .mockRejectedValueOnce(pushError(429, { "retry-after": "3" }))
      .mockRejectedValueOnce(pushError(429, { "retry-after": "120" }))
      .mockResolvedValueOnce({ statusCode: 201 });
    expect(await sendPush(SUB, { title: "Test" }, { sleep })).toBe("sent");
    expect(sleep.mock.calls).toEqual([[3_000], [10_000]]);
  });

  it("réessaie une panne du service ou du réseau deux fois, puis abandonne", async () => {
    sendNotification
      .mockRejectedValueOnce(pushError(503))
      .mockRejectedValueOnce(new Error("Socket timeout"))
      .mockRejectedValueOnce(pushError(502));
    expect(await sendPush(SUB, { title: "Test" }, { sleep })).toBe("error");
    expect(sendNotification).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls).toEqual([[1_000], [4_000]]);
  });

  it("ne réessaie pas une requête refusée", async () => {
    sendNotification.mockRejectedValue(pushError(400));
    expect(await sendPush(SUB, { title: "Test" }, { sleep })).toBe("error");
    expect(sendNotification).toHaveBeenCalledOnce();
    expect(sleep).not.toHaveBeenCalled();
  });

  it("ne journalise ni l'adresse ni le contenu en cas d'échec", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    sendNotification.mockRejectedValue(
      Object.assign(new Error("secret-body"), {
        statusCode: 500,
        endpoint: "https://web.push.apple.com/secret-device",
      }),
    );
    const sub = { endpoint: "https://web.push.apple.com/secret-device", ...keys };
    expect(await sendPush(sub, { title: "Test" }, { sleep })).toBe("error");
    const output = JSON.stringify(log.mock.calls);
    expect(output).toContain("500");
    expect(output).not.toContain("secret");
  });
});

describe("boundPayload", () => {
  it("raccourcit le titre et le corps, garde un lien interne", () => {
    const payload = boundPayload({
      title: "Préparer le dossier de candidature pour l'atelier",
      body: "x".repeat(200),
      url: "/routines/abc/lecture",
      tag: "t".repeat(100),
    });
    expect(payload.title).toHaveLength(30);
    expect(payload.title.endsWith("…")).toBe(true);
    expect(payload.body).toHaveLength(80);
    expect(payload.url).toBe("/routines/abc/lecture");
    expect(payload.tag).toHaveLength(64);
  });

  it.each([
    "https://ailleurs.example",
    "//ailleurs.example",
    "/\\ailleurs.example",
    "javascript:x",
  ])("refuse le lien %s", (url) => {
    expect(boundPayload({ title: "Test", url }).url).toBe("/");
  });

  it("ne laisse jamais une notification sans titre", () => {
    expect(boundPayload({ title: "   ", body: "  " })).toEqual({ title: "Bloom", url: "/" });
  });
});

describe("deliveryReport", () => {
  it("compte un appareil qui a reçu au moins une fois comme un succès", () => {
    expect(
      deliveryReport([
        { subscriptionId: "a", result: "sent" },
        { subscriptionId: "a", result: "error" },
        { subscriptionId: "b", result: "error" },
        { subscriptionId: "b", result: "error" },
        { subscriptionId: "c", result: "gone" },
      ]),
    ).toEqual({ sent: 1, succeeded: ["a"], gone: ["c"], failed: ["b"] });
  });
});

describe("mapLimit", () => {
  it("garde l'ordre et ne dépasse jamais la limite", async () => {
    let running = 0;
    let peak = 0;
    const results = await mapLimit([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running--;
      return n * 2;
    });
    expect(results).toEqual([2, 4, 6, 8, 10, 12, 14]);
    expect(peak).toBe(3);
    expect(await mapLimit([], 3, async () => 1)).toEqual([]);
  });
});
