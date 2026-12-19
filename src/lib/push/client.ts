"use client";

import { getVapidPublicKey } from "@/lib/env";
import { urlBase64ToUint8Array } from "./encoding";

export type PushSupport = "supported" | "needs-install" | "unsupported";

/** Sur iPhone, le push n'existe que dans l'app installée sur l'écran d'accueil. */
export function getPushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const hasApis =
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  if (isIOS && !standalone) return "needs-install";
  return hasApis ? "supported" : "unsupported";
}

/**
 * À appeler UNIQUEMENT dans un gestionnaire de clic (exigence iOS).
 * Demande la permission, abonne l'appareil et l'enregistre côté serveur.
 */
export async function enablePushNotifications(): Promise<boolean> {
  if (getPushSupport() !== "supported") return false;

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return false;

  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(getVapidPublicKey()),
    }));

  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription.toJSON()),
  });
  return res.ok;
}
