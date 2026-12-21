"use client";

import { BellIcon, XIcon } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { BloomCard } from "@/components/bloom/card";
import { Button } from "@/components/ui/button";
import { getPushState, isInstalledApp, type PushState } from "@/lib/push/client";
import { readFlag, STORAGE, writeFlag } from "./device";
import { notify, openRemindersIntro, storeRevision, subscribe } from "./store";

const dismissed = () => readFlag(STORAGE.remindersCardDismissed) === "1";

/**
 * Sur Aujourd'hui, dans l'app installée, tant que les rappels ne sont pas actifs sur
 * cet appareil : un mot discret qui ramène à « Rappels doux ». Fermable pour de bon.
 */
export function RemindersCard() {
  const [state, setState] = useState<PushState | null>(null);
  const hidden = useSyncExternalStore(subscribe, dismissed, () => true);
  // L'écran des rappels a pu changer l'état : on relit à chaque notification du store.
  const version = useSyncExternalStore(subscribe, storeRevision, () => 0);

  useEffect(() => {
    if (!isInstalledApp()) return;
    let active = true;
    void getPushState().then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [version]);

  if (hidden || (state !== "available" && state !== "denied")) return null;

  function dismiss() {
    writeFlag(STORAGE.remindersCardDismissed, "1");
    notify();
  }

  return (
    <BloomCard variant="lavender" className="flex items-start gap-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-card/70">
        <BellIcon aria-hidden="true" className="size-5" />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="space-y-1">
          <h2 className="font-semibold">
            {state === "denied" ? "Tes rappels sont en pause" : "Active tes rappels doux"}
          </h2>
          <p className="text-sm">
            {state === "denied"
              ? "Pour les recevoir, ouvre Réglages › Notifications › Bloom et autorise les notifications."
              : "Bloom peut te murmurer tes routines et tes gorgées d'eau au bon moment."}
          </p>
        </div>
        {state === "available" && (
          <Button size="lg" className="rounded-full" onClick={openRemindersIntro}>
            Choisir mes rappels
          </Button>
        )}
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="-mt-1 -mr-2 shrink-0"
        aria-label="Masquer ce conseil"
        onClick={dismiss}
      >
        <XIcon />
      </Button>
    </BloomCard>
  );
}
