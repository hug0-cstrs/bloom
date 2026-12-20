"use client";

import { useState } from "react";
import { MoonIcon } from "@/components/bloom/icons";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { LOGIN_PATH } from "@/lib/auth/paths";
import { signOut } from "./actions";
import { clearLocalData } from "./local-data";
import { MESSAGES } from "./logic";
import { Medallion } from "./screen";

export function SignOutSheet() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function leave() {
    setPending(true);
    setError("");
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      const subscription = await registration?.pushManager?.getSubscription();
      const result = await signOut({ pushEndpoint: subscription?.endpoint });
      if (!result.ok) throw new Error("Sign-out refused");
      await subscription?.unsubscribe().catch(() => false);
      await clearLocalData();
      // Rechargement complet : rien de ce qui était affiché ne reste en mémoire.
      window.location.replace(LOGIN_PATH);
    } catch {
      setError(navigator.onLine ? MESSAGES.unexpected : MESSAGES.network);
      setPending(false);
    }
  }

  return (
    <Drawer showSwipeHandle>
      <DrawerTrigger render={<Button variant="outline" className="w-full bg-card" />}>
        Me déconnecter
      </DrawerTrigger>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <div className="space-y-6 px-6 pt-6 pb-safe-6 text-center">
          <Medallion>
            <MoonIcon />
          </Medallion>
          <div className="space-y-2">
            <DrawerTitle>Tu nous quittes pour l&apos;instant ?</DrawerTitle>
            <DrawerDescription className="text-base">
              Tu pourras te reconnecter à tout moment, tes données restent en sécurité.
            </DrawerDescription>
          </div>
          <p role="alert" className="text-sm text-destructive empty:hidden">
            {error}
          </p>
          <div className="space-y-3">
            <Button size="lg" disabled={pending} onClick={leave} className="w-full">
              {pending ? "Un instant…" : "Me déconnecter"}
            </Button>
            <DrawerClose render={<Button variant="ghost" size="lg" className="w-full" />}>
              Rester encore un peu
            </DrawerClose>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
