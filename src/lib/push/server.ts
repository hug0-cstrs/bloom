import "server-only";
import { sendNotification, WebPushError } from "web-push";
import { getVapidDetails } from "@/lib/env.server";
import { logError } from "@/lib/log";
import { isAllowedPushEndpoint } from "./endpoint";

export type PushPayload = { title: string; body?: string; url?: string; tag?: string };
export type StoredSubscription = { endpoint: string; p256dh: string; auth: string };

/** Envoie une notification. Retourne "gone" si l'abonnement n'existe plus (à supprimer). */
export async function sendPush(
  sub: StoredSubscription,
  payload: PushPayload,
): Promise<"sent" | "gone" | "error"> {
  // Revérifié à l'envoi : la ligne a pu être écrite via l'API Supabase, sans passer par notre route.
  if (!isAllowedPushEndpoint(sub.endpoint)) return "gone";

  const vapidDetails = getVapidDetails();
  try {
    await sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      {
        TTL: 60 * 60,
        urgency: "normal",
        vapidDetails,
      },
    );
    return "sent";
  } catch (error) {
    if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
      return "gone";
    }
    logError("Push delivery failed", error);
    return "error";
  }
}
