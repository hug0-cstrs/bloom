"use client";

import { useEffect } from "react";
import { clearLocalData } from "@/features/auth/local-data";

/** Arrête les notifications et vide l'appareil : le compte n'existe plus. */
async function leaveDevice() {
  const registration = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
  const subscription = await registration?.pushManager?.getSubscription().catch(() => null);
  await subscription?.unsubscribe().catch(() => false);
  await clearLocalData().catch(() => undefined);
}

/** Monté par `/au-revoir` seulement quand il n'y a plus de session. */
export function LeaveDevice() {
  useEffect(() => {
    void leaveDevice();
  }, []);
  return null;
}
