"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent } from "react";
import { toast } from "sonner";
import type { Gesture } from "./outbox";
import { outbox, reset, show } from "./use-outbox";

/** Au-delà, une fête ou un refus ne parlerait plus à personne. */
const RECENT_MS = 60_000;
const isRecent = ({ at }: Gesture) => Date.now() - at < RECENT_MS;

/** Fête l'objectif atteint. */
function celebrate(gesture: Gesture, data: unknown) {
  if (gesture.kind !== "habit" || !gesture.input.goal || !isRecent(gesture)) return;
  toast.success(
    (data as { bloomed?: boolean } | undefined)?.bloomed
      ? "La fleur du jour est éclose 🌸"
      : "Bien joué, ton jardin grandit 🌱",
  );
}

/** Reprend les gestes gardés pour ce compte, et les envoie dès que le réseau le permet. */
export function OutboxKeeper({ account }: { account: string }) {
  const router = useRouter();

  const onRefused = useEffectEvent((gesture: Gesture, error: string) => {
    if (isRecent(gesture)) toast.error(error);
    // Tâche ou habitude supprimée ailleurs : l'écran la retire.
    router.refresh();
  });
  const onSignedOut = useEffectEvent((error: string) => {
    toast.error(error);
    // Le proxy ouvre la connexion. Les gestes attendent le retour de ce compte.
    router.refresh();
  });

  useEffect(() => {
    const close = outbox.open(account, {
      loaded: (gestures) => show((shown) => ({ ...shown, gestures })),
      removed: (n) =>
        show((shown) => ({
          ...shown,
          gestures: shown.gestures.filter((gesture) => gesture.n !== n),
        })),
      waiting: (waiting) => show((shown) => ({ ...shown, waiting })),
      sent: celebrate,
      refused: (gesture, error) => onRefused(gesture, error),
      signedOut: (error) => onSignedOut(error),
    });
    const resume = () => {
      if (document.visibilityState === "visible") void outbox.flush();
    };
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
      close();
      // Rien de ce compte ne doit s'afficher pour le suivant.
      reset();
    };
  }, [account]);

  return null;
}
