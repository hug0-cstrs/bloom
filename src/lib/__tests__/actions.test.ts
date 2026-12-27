import { redirect } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ActionError, authedAction } from "../actions";

const { getClaims } = vi.hoisted(() => ({ getClaims: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims } }),
}));

const schema = z.object({ glasses: z.number().int().positive() });
const UNEXPECTED = "Ça n'a pas pu être enregistré. Réessaie dans un instant.";

beforeEach(() => {
  getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } }, error: null });
});

afterEach(() => {
  vi.restoreAllMocks();
  getClaims.mockReset();
});

describe("authedAction", () => {
  it("transmet les données validées et l'identifiant issu de la session", async () => {
    const action = authedAction(schema, async (input, { userId }) => ({ ...input, userId }));
    expect(await action({ glasses: 2 })).toEqual({
      ok: true,
      data: { glasses: 2, userId: "user-1" },
    });
  });

  it("refuse une entrée invalide sans exécuter l'action", async () => {
    const handler = vi.fn();
    const result = await authedAction(schema, handler)({ glasses: -1 });
    expect(result.ok).toBe(false);
    expect(handler).not.toHaveBeenCalled();
  });

  it.each([
    ["aucune session", { data: null, error: null }],
    ["jeton refusé", { data: null, error: new Error("invalid JWT") }],
  ])("refuse l'accès : %s", async (_label, claims) => {
    getClaims.mockResolvedValue(claims);
    const handler = vi.fn();
    expect(await authedAction(schema, handler)({ glasses: 1 })).toEqual({
      ok: false,
      error: "Ta session a expiré, reconnecte-toi.",
      retry: "session",
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("affiche le message d'une ActionError", async () => {
    const action = authedAction(schema, async () => {
      throw new ActionError("Tu as déjà trois priorités.");
    });
    expect(await action({ glasses: 1 })).toEqual({
      ok: false,
      error: "Tu as déjà trois priorités.",
    });
  });

  it("masque une erreur de base, à l'écran comme dans les logs", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const action = authedAction(schema, async () => {
      throw Object.assign(new Error("Key (email)=(secret@example.com) exists"), { code: "23505" });
    });
    expect(await action({ glasses: 1 })).toEqual({
      ok: false,
      error: UNEXPECTED,
      retry: "later",
    });
    expect(JSON.stringify(log.mock.calls)).toContain("23505");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret@example.com");
  });

  it("masque aussi une panne pendant la vérification de la session", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getClaims.mockRejectedValue(new Error("network"));
    expect(await authedAction(schema, vi.fn())({ glasses: 1 })).toEqual({
      ok: false,
      error: UNEXPECTED,
      retry: "later",
    });
  });

  it("laisse passer une redirection", async () => {
    const action = authedAction(schema, async () => redirect("/connexion"));
    await expect(action({ glasses: 1 })).rejects.toThrow("NEXT_REDIRECT");
  });
});
