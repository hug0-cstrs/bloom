import "server-only";
import { sendNotification, WebPushError } from "web-push";
import { getVapidDetails } from "@/lib/env.server";
import { logError } from "@/lib/log";
import { isAllowedPushEndpoint } from "./endpoint";

export type PushPayload = { title: string; body?: string; url?: string; tag?: string };
export type StoredSubscription = { endpoint: string; p256dh: string; auth: string };
export type PushResult = "sent" | "gone" | "error";

/** Bornes du contenu (docs/CONTENT.md § 4) : une notification reste courte. */
const LIMITS = { title: 30, body: 80, tag: 64 } as const;
/** Délais avant chaque nouvel essai, puis plafond d'un `Retry-After`. */
const BACKOFF_MS = [1_000, 4_000] as const;
const MAX_RETRY_AFTER_MS = 10_000;
const SOCKET_TIMEOUT_MS = 10_000;

const clip = (text: string, max: number) => {
  const clean = text.trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
};

/** Chemin interne seulement, comme la contrainte de la base et sw.js. */
const isInternalPath = (url: string) =>
  /^\/([^/\\\p{Cc}][^\\\p{Cc}]*)?$/u.test(url) && url.length <= 500;

/** Contenu borné : titre et corps raccourcis, lien interne ou accueil. */
export function boundPayload(payload: PushPayload): PushPayload {
  return {
    title: clip(payload.title, LIMITS.title) || "Bloom",
    ...(payload.body?.trim() && { body: clip(payload.body, LIMITS.body) }),
    url: payload.url && isInternalPath(payload.url) ? payload.url : "/",
    ...(payload.tag && { tag: payload.tag.slice(0, LIMITS.tag) }),
  };
}

/** Une erreur passagère vaut un nouvel essai : saturation, panne du service, réseau. */
function isTransient(error: unknown): boolean {
  if (error instanceof WebPushError) return error.statusCode === 429 || error.statusCode >= 500;
  return true;
}

/** Délai demandé par le service (`Retry-After` en secondes), borné ; sinon le palier prévu. */
function retryDelay(error: unknown, attempt: number): number {
  const fallback = BACKOFF_MS[attempt] ?? BACKOFF_MS.at(-1)!;
  if (!(error instanceof WebPushError)) return fallback;
  const header = (error.headers as Record<string, string | undefined> | undefined)?.["retry-after"];
  const seconds = Number(header);
  if (!header || !Number.isFinite(seconds) || seconds < 0) return fallback;
  return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Envoie une notification, avec jusqu'à 2 nouveaux essais sur une erreur passagère.
 * « gone » : l'abonnement n'existe plus et doit être supprimé.
 */
export async function sendPush(
  sub: StoredSubscription,
  payload: PushPayload,
  { sleep = wait }: { sleep?: (ms: number) => Promise<void> } = {},
): Promise<PushResult> {
  // Revérifié à l'envoi : la ligne a pu être écrite via l'API Supabase, sans passer par notre route.
  if (!isAllowedPushEndpoint(sub.endpoint)) return "gone";

  const vapidDetails = getVapidDetails();
  const body = JSON.stringify(boundPayload(payload));
  for (let attempt = 0; ; attempt++) {
    try {
      await sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        body,
        { TTL: 60 * 60, urgency: "normal", timeout: SOCKET_TIMEOUT_MS, vapidDetails },
      );
      return "sent";
    } catch (error) {
      if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
        return "gone";
      }
      if (attempt >= BACKOFF_MS.length || !isTransient(error)) {
        logError("Push delivery failed", error);
        return "error";
      }
      await sleep(retryDelay(error, attempt));
    }
  }
}

/** Applique `run` à chaque élément, `limit` à la fois : ni file interminable, ni rafale. */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  run: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await run(items[index]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/**
 * Bilan d'un passage : un appareil qui a reçu au moins une notification compte comme
 * un succès ; un appareil expiré est à supprimer ; les autres échecs sont comptés.
 */
export function deliveryReport(results: readonly { subscriptionId: string; result: PushResult }[]) {
  const ids = (wanted: PushResult) =>
    new Set(results.filter((r) => r.result === wanted).map((r) => r.subscriptionId));
  const succeeded = ids("sent");
  const gone = ids("gone");
  const failed = [...ids("error")].filter((id) => !succeeded.has(id) && !gone.has(id));
  return {
    sent: results.filter((r) => r.result === "sent").length,
    succeeded: [...succeeded],
    gone: [...gone],
    failed,
  };
}
