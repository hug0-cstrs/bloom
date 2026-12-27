"use client";

import { useLayoutEffect, useState } from "react";
import { toast } from "sonner";
import { setEnergy, setMood, setSleep } from "@/features/checkins/actions";
import { incrementHabit } from "@/features/habits/actions";
import { checkItem } from "@/features/shopping/actions";
import { toggleTask } from "@/features/tasks/actions";
import type { ActionResult } from "@/lib/actions";
import { copiedAt } from "@/lib/offline-copy";
import { createOutbox, withGesture, type Gesture, type Inputs, type Kind } from "./outbox";

type Shown = {
  gestures: Gesture[];
  /** Vrai quand un geste attend le réseau. */
  waiting: boolean;
};
type Change = (shown: Shown) => Shown;

/**
 * Pas de contexte React : le changer pendant que la page arrive du serveur ferait redessiner les
 * cartes encore en route, un instant en double. Chaque composant s'abonne une fois affiché.
 */
const EMPTY: Shown = { gestures: [], waiting: false };
let latest = EMPTY;
const listeners = new Set<(change: Change) => void>();

export function show(change: Change): void {
  latest = change(latest);
  listeners.forEach((listener) => listener(change));
}
export const reset = () => show(() => EMPTY);

function subscribe(listener: (change: Change) => void) {
  listener(() => latest);
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Vide au premier rendu, comme sur le serveur, puis à jour avant que l'écran ne s'affiche. */
export function useOutbox(): Shown {
  const [shown, setShown] = useState(EMPTY);
  useLayoutEffect(() => subscribe(setShown), []);
  return shown;
}

/** Gestes pas encore enregistrés, à montrer par-dessus les données du serveur. */
export function usePending<K extends Kind>(kind: K): Gesture<K>[] {
  const mine = useOutbox().gestures.filter((gesture) => gesture.kind === kind);
  return mine as unknown as Gesture<K>[];
}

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

/** Une seule file pour toute l'app : le même geste se voit partout à la fois. */
export const outbox = createOutbox(send);

export const OLD_COPY =
  "Cette page est celle d'un autre jour. Tu pourras y noter au retour du réseau.";

/** Montre et garde le geste, puis l'envoie. Faux si la page ne permet plus de noter. */
export function push<K extends Kind>(kind: K, input: Inputs[K]): boolean {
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
  show((shown) => ({ ...shown, gestures: withGesture(shown.gestures, gesture) }));
  outbox.push(gesture);
  return true;
}
