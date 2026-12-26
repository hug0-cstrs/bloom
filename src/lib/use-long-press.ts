import { useEffect, useRef, type MouseEvent, type PointerEvent, type TouchEvent } from "react";

const LONG_PRESS = 450;
/** Au-delà, le doigt fait défiler l'écran. */
const MOVE_TOLERANCE = 10;

/** À joindre au bouton : ni sélection de texte ni menu d'iOS sous le doigt. */
export const HOLDABLE = "touch-manipulation select-none [-webkit-touch-callout:none]";

/**
 * Tap : `onTap`. Appui long ou clic droit : `onHold`, à proposer aussi par un autre chemin au
 * clavier et au lecteur d'écran. Sans `onHold`, un bouton ordinaire.
 */
export function useLongPress({ onTap, onHold }: { onTap: () => void; onHold?: () => void }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const origin = useRef({ x: 0, y: 0 });
  const held = useRef(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  const cancel = () => clearTimeout(timer.current);

  return {
    onPointerDown(event: PointerEvent) {
      held.current = false;
      if (!onHold || event.button !== 0) return;
      origin.current = { x: event.clientX, y: event.clientY };
      cancel();
      timer.current = setTimeout(() => {
        held.current = true;
        onHold();
      }, LONG_PRESS);
    },
    onPointerMove(event: PointerEvent) {
      const { x, y } = origin.current;
      if (Math.hypot(event.clientX - x, event.clientY - y) > MOVE_TOLERANCE) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onTouchEnd(event: TouchEvent) {
      // La feuille s'est ouverte sous le doigt : sans ceci, le relâcher cliquerait dedans.
      if (held.current) event.preventDefault();
    },
    onContextMenu(event: MouseEvent) {
      if (!onHold) return;
      event.preventDefault();
      cancel();
      onHold();
    },
    onClick(event: MouseEvent) {
      // La fin d'un appui long n'est pas un tap. `detail` vaut 0 au clavier.
      if (held.current && event.detail > 0) return;
      onTap();
    },
  };
}
