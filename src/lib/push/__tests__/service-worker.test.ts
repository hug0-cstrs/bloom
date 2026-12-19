import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync("public/sw.js", "utf8");
const ORIGIN = "https://bloom.example";

type Listener = (event: Record<string, unknown>) => void;

/** Exécute le vrai `public/sw.js` dans un environnement minimal. */
function loadServiceWorker() {
  const listeners: Record<string, Listener> = {};
  const openWindow = vi.fn();
  const showNotification = vi.fn();
  const self = {
    addEventListener: (type: string, listener: Listener) => (listeners[type] = listener),
    location: { origin: ORIGIN },
    clients: { matchAll: async () => [], openWindow },
    registration: { showNotification },
  };
  new Function("self", source)(self);

  const dispatch = async (type: string, event: Record<string, unknown>) => {
    let pending: unknown;
    listeners[type]?.({ ...event, waitUntil: (promise: unknown) => (pending = promise) });
    await pending;
  };
  return { dispatch, openWindow, showNotification };
}

async function click(url: unknown) {
  const { dispatch, openWindow } = loadServiceWorker();
  await dispatch("notificationclick", { notification: { close: vi.fn(), data: { url } } });
  return openWindow.mock.calls[0]?.[0];
}

describe("service worker", () => {
  it.each([
    ["/routines/42/lecture", `${ORIGIN}/routines/42/lecture`],
    [`${ORIGIN}/suivi?vue=mois`, `${ORIGIN}/suivi?vue=mois`],
  ])("ouvre une page de Bloom : %s", async (url, expected) => {
    expect(await click(url)).toBe(expected);
  });

  it.each([
    "https://site.example",
    "//site.example",
    "/\\site.example",
    "/\t/site.example",
    "javascript:alert(1)",
    "https://",
    undefined,
    null,
    42,
  ])("revient à l'accueil pour une adresse refusée : %s", async (url) => {
    const opened = await click(url);
    expect(new URL(opened).origin).toBe(ORIGIN);
  });

  it("affiche une notification même si le contenu est illisible", async () => {
    const { dispatch, showNotification } = loadServiceWorker();
    await dispatch("push", {
      data: {
        json: () => {
          throw new SyntaxError();
        },
        text: () => "Bonjour",
      },
    });
    expect(showNotification).toHaveBeenCalledWith(
      "Bloom",
      expect.objectContaining({ body: "Bonjour" }),
    );
  });
});
