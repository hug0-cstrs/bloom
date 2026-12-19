import { describe, expect, it } from "vitest";
import { isAllowedPushEndpoint } from "../endpoint";

describe("isAllowedPushEndpoint", () => {
  it.each([
    "https://web.push.apple.com/QGk3abc",
    "https://fcm.googleapis.com/fcm/send/abc:def",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ])("accepte %s", (endpoint) => {
    expect(isAllowedPushEndpoint(endpoint)).toBe(true);
  });

  it.each([
    "http://web.push.apple.com/abc",
    "https://127.0.0.1/abc",
    "https://169.254.169.254/latest/meta-data",
    "https://localhost/abc",
    "https://site.example/web.push.apple.com",
    "https://web.push.apple.com.site.example/abc",
    "https://evilpush.apple.com/abc",
    "https://web.push.apple.com:8443/abc",
    "https://user:pass@web.push.apple.com/abc",
    "https://web.push.apple.com@site.example/abc",
    "file:///etc/passwd",
    "pas une adresse",
    `https://web.push.apple.com/${"a".repeat(2048)}`,
  ])("refuse %s", (endpoint) => {
    expect(isAllowedPushEndpoint(endpoint)).toBe(false);
  });
});
