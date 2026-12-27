"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { setEnergy, setMood, setSleep } from "@/features/checkins/actions";
import { incrementHabit } from "@/features/habits/actions";
import { checkItem } from "@/features/shopping/actions";
import { toggleTask } from "@/features/tasks/actions";
import type { ActionResult } from "@/lib/actions";
import { copiedAt } from "@/lib/offline-copy";
import { createOutbox, withGesture, type Gesture, type Inputs, type Kind } from "./outbox";
import { OutboxContext } from "./use-outbox";

export const OLD_COPY =
  "Cette page est celle d'un autre jour. Tu pourras y noter au retour du réseau.";

/** Au-delà, une fête ou un refus ne parlerait plus à personne. */
const RECENT_MS = 60_000;
const isRecent = ({ at }: Gesture) => Date.now() - at < RECENT_MS;

function send({ n, at, kind, input }: Gesture): Promise<ActionResult<unknown>> {
  switch (kind) {
    case "mood":
      return setMood(input);
    case "sleep":
      return setSleep(input);
    case "energy":
      return setEnergy(input);
    case "habit":
      return incrementHabit({ ...input, tap: n });
    case "task":
      return toggleTask({ ...input, at: new Date(at).toISOString() });
    case "item":
      return checkItem(input);
  }
}

const outbox = createOutbox(send);

/** Une seule file pour toute l'app : le même geste se voit partout à la fois. */
export function OutboxProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [account, setAccount] = useState<string | null>(null);
  const [gestures, setGestures] = useState<Gesture[]>([]);
  const [waiting, setWaiting] = useState(false);

  const onSent = useEffectEvent((gesture: Gesture, data: unknown) => {
    if (gesture.kind !== "habit" || !gesture.input.goal || !isRecent(gesture)) return;
    toast.success(
      (data as { bloomed?: boolean } | undefined)?.bloomed
        ? "La fleur du jour est éclose 🌸"
        : "Bien joué, ton jardin grandit 🌱",
    );
  });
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
    if (!account) return;
    const close = outbox.open(account, {
      loaded: setGestures,
      removed: (n) => setGestures((current) => current.filter((gesture) => gesture.n !== n)),
      waiting: setWaiting,
      sent: (gesture, data) => onSent(gesture, data),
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
    };
  }, [account]);

  function push<K extends Kind>(kind: K, input: Inputs[K]): boolean {
    const now = new Date();
    // Une liste de courses vaut pour tous les jours ; le reste compte pour une journée précise.
    if (
      kind !== "item" &&
      copiedAt !== null &&
      new Date(copiedAt).toDateString() !== now.toDateString()
    ) {
      toast.error(OLD_COPY);
      return false;
    }
    const gesture = { n: crypto.randomUUID(), at: now.getTime(), kind, input } as Gesture;
    setGestures((current) => withGesture(current, gesture));
    outbox.push(gesture);
    return true;
  }

  return <OutboxContext value={{ gestures, waiting, push, setAccount }}>{children}</OutboxContext>;
}

/** Dit à qui sont les gestes. Rendu par le serveur, une fois la session lue. */
export function OutboxAccount({ id }: { id: string }) {
  const { setAccount } = use(OutboxContext);
  useEffect(() => setAccount(id), [setAccount, id]);
  return null;
}
