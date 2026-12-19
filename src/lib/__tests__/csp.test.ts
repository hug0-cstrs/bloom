import { describe, expect, it } from "vitest";
import { buildCsp, createNonce } from "../csp";

const directive = (csp: string, name: string) =>
  csp.split("; ").find((part) => part.startsWith(`${name} `));

describe("createNonce", () => {
  it("est imprévisible et assez long", () => {
    const nonces = new Set(Array.from({ length: 100 }, createNonce));
    expect(nonces.size).toBe(100);
    for (const nonce of nonces) expect(atob(nonce)).toHaveLength(16);
  });
});

describe("buildCsp", () => {
  it("n'autorise aucun script en ligne ni eval en production", () => {
    const scripts = directive(buildCsp("abc", false), "script-src");
    expect(scripts).toContain("'nonce-abc'");
    expect(scripts).not.toContain("unsafe");
  });

  it("interdit l'affichage dans un autre site et l'envoi de données ailleurs", () => {
    const csp = buildCsp("abc", false);
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(csp, "connect-src")).toBe("connect-src 'self'");
    expect(directive(csp, "form-action")).toBe("form-action 'self'");
  });
});
