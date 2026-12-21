"use client";

import { getVapidPublicKey } from "@/lib/env";
import { urlBase64ToUint8Array } from "./encoding";

export type PushSupport = "supported" | "needs-install" | "unsupported";

/** Bloom ouverte depuis l'écran d'accueil (ou installée sur ordinateur), pas dans un onglet. */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Sur iPhone, le push n'existe que dans l'app installée sur l'écran d'accueil. */
export function getPushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const hasApis =
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  if (isIOS && !isInstalledApp()) return "needs-install";
  return hasApis ? "supported" : "unsupported";
}

export type PushActivation = "enabled" | "denied" | "unsupported" | "failed";

/**
 * À appeler UNIQUEMENT dans un gestionnaire de clic (exigence iOS), et en premier :
 * aucune attente ne doit précéder la demande de permission.
 * Demande la permission, abonne l'appareil et l'enregistre côté serveur.
 */
export async function enablePushNotifications(): Promise<PushActivation> {
  if (getPushSupport() !== "supported") return "unsupported";

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "failed";

  try {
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
    return res.ok ? "enabled" : "failed";
  } catch {
    return "failed";
  }
}

/** `serviceWorker.ready` n'aboutit jamais sans service worker : on n'attend pas plus de 3 s. */
function readyRegistration(): Promise<ServiceWorkerRegistration | null> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 3_000)),
  ]);
}

export type PushState = "enabled" | "available" | "denied" | "unsupported" | "needs-install";

/** État des rappels sur cet appareil, sans rien demander. */
export async function getPushState(): Promise<PushState> {
  const support = getPushSupport();
  if (support !== "supported") return support;
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted") return "available";
  try {
    const registration = await readyRegistration();
    if (!registration) return "available";
    return (await registration.pushManager.getSubscription()) ? "enabled" : "available";
  } catch {
    return "available";
  }
}

/** Notification d'essai vers les appareils du compte. */
export async function sendTestNotification(): Promise<boolean> {
  try {
    const res = await fetch("/api/push/test", { method: "POST" });
    return res.ok;
  } catch {
    return false;
  }
}
