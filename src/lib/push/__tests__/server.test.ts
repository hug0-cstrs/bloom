import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendPush } from "../server";

const { sendNotification } = vi.hoisted(() => ({ sendNotification: vi.fn() }));
vi.mock("web-push", async (importOriginal) => ({
  ...(await importOriginal<typeof import("web-push")>()),
  sendNotification,
}));

const keys = { p256dh: "p", auth: "a" };

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "publique");
  vi.stubEnv("VAPID_PRIVATE_KEY", "privee");
  vi.stubEnv("VAPID_SUBJECT", "mailto:test@example.com");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  sendNotification.mockReset();
});

describe("sendPush", () => {
  it("n'appelle jamais une adresse hors liste, même présente en base", async () => {
    const sub = { endpoint: "https://169.254.169.254/latest", ...keys };
    expect(await sendPush(sub, { title: "Test" })).toBe("gone");
    expect(sendNotification).not.toHaveBeenCalled();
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
    expect(await sendPush(sub, { title: "Test" })).toBe("error");
    const output = JSON.stringify(log.mock.calls);
    expect(output).toContain("500");
    expect(output).not.toContain("secret");
  });
});
