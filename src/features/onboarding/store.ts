"use client";

/**
 * État d'onboarding partagé entre écrans, lu avec `useSyncExternalStore` :
 * le guide, l'écran des rappels et la carte d'Aujourd'hui se répondent sans contexte.
 */

import { clearFlag, STORAGE } from "./device";

const listeners = new Set<() => void>();
let remindersIntroRequested = false;
let revision = 0;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Un autre onglet a pu changer un marqueur.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** À appeler après chaque écriture d'un marqueur. */
export function notify(): void {
  revision++;
  for (const listener of listeners) listener();
}

/** La carte d'Aujourd'hui rouvre l'écran des rappels. */
export function openRemindersIntro(): void {
  remindersIntroRequested = true;
  notify();
}

export function closeRemindersIntro(): void {
  remindersIntroRequested = false;
  notify();
}

export const remindersIntroOpen = () => remindersIntroRequested;

/** Change à chaque notification : de quoi relire un état que le store ne porte pas. */
export const storeRevision = () => revision;

/** « Installer Bloom » du profil : le guide revient, même après « Passer ». */
export function reopenInstallGuide(): void {
  clearFlag(STORAGE.installDismissedAt);
  notify();
}
