import "server-only";
import { sendNotification, WebPushError } from "web-push";

export type PushPayload = { title: string; body?: string; url?: string; tag?: string };
export type StoredSubscription = { endpoint: string; p256dh: string; auth: string };

/** Envoie une notification. Retourne "gone" si l'abonnement n'existe plus (à supprimer). */
export async function sendPush(
  sub: StoredSubscription,
  payload: PushPayload,
): Promise<"sent" | "gone" | "error"> {
  try {
    await sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      {
        TTL: 60 * 60,
        urgency: "normal",
        vapidDetails: {
          subject: process.env.VAPID_SUBJECT!,
          publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
          privateKey: process.env.VAPID_PRIVATE_KEY!,
        },
      },
    );
    return "sent";
  } catch (error) {
    if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
      return "gone";
    }
    console.error("[Bloom] Échec d'envoi push", error);
    return "error";
  }
}
