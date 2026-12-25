"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { isClosed, resumeKeeping, subscribeToLock } from "./lock-store";

/** Un journal ouvert : son contenu quitte l'écran dès que le verrou retombe. */
export function JournalGate({ closed, children }: { closed: ReactNode; children: ReactNode }) {
  const shut = useSyncExternalStore(subscribeToLock, isClosed, () => false);
  useEffect(resumeKeeping, []);
  return shut ? closed : <div data-journal="">{children}</div>;
}
