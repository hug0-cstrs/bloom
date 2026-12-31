/// <reference types="react/experimental" />
import { ViewTransition, type ReactNode } from "react";

/** `transitionTypes` d'un lien : sans eux, l'écran change sans tourner la page. */
export const TURN_NEXT = ["page-next"];
export const TURN_BACK = ["page-back"];

/**
 * Un écran du grimoire, comme une page de livre reliée à gauche. Vers une fiche, la page quittée
 * se tourne ; au retour, elle retombe par-dessus. Les classes sont animées dans `globals.css`.
 * Il couvre l'écran jusqu'aux bords, marges de `main` comprises : une page n'a pas de trou.
 */
export function PageTurn({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      default="none"
      exit={{ "page-next": "leaf-lift", "page-back": "leaf-rest", default: "none" }}
      enter={{ "page-next": "leaf-rest", "page-back": "leaf-fall", default: "none" }}
    >
      <div
        data-leaf=""
        className="-mx-5 mb-[calc(-8rem-env(safe-area-inset-bottom))] min-h-dvh px-5 pb-safe-32 lg:-mx-10 lg:-mb-12 lg:px-10 lg:pb-12"
      >
        {children}
      </div>
    </ViewTransition>
  );
}
