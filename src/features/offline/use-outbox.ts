"use client";

import { createContext, use, useSyncExternalStore } from "react";
import type { Gesture, Inputs, Kind } from "./outbox";

export type Outbox = {
  gestures: Gesture[];
  /** Vrai quand un geste attend le réseau. */
  waiting: boolean;
  /** Montre et garde le geste, puis l'envoie. Faux si la page ne permet plus de noter. */
  push: <K extends Kind>(kind: K, input: Inputs[K]) => boolean;
  setAccount: (id: string) => void;
};

export const OutboxContext = createContext<Outbox>({
  gestures: [],
  waiting: false,
  push: () => false,
  setAccount: () => undefined,
});

export const useOutbox = () => use(OutboxContext);

const never = () => () => undefined;
const NONE: Gesture[] = [];

/** Gestes pas encore enregistrés, à montrer par-dessus les données du serveur. */
export function usePending<K extends Kind>(kind: K): Gesture<K>[] {
  const { gestures } = useOutbox();
  // Une carte reçue après les autres s'affiche d'abord telle que le serveur l'a envoyée.
  const hydrated = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const mine = (hydrated ? gestures : NONE).filter((gesture) => gesture.kind === kind);
  return mine as unknown as Gesture<K>[];
}
