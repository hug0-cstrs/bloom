"use client";

import { useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { Habit } from "./queries";

/**
 * Ligne au-dessus des habitudes : le dernier ajout et « Annuler », car un tap part vite.
 * Elle garde sa hauteur et ne recouvre rien : on peut continuer à toucher les pastilles.
 */
export function TapUndo({
  habit,
  onUndo,
  children,
}: {
  /** Habitude du dernier tap, avec sa valeur affichée. */
  habit: Pick<Habit, "name" | "value" | "target" | "unit"> | null | undefined;
  onUndo: () => void;
  /** Texte de la ligne quand il n'y a rien à annuler. */
  children?: ReactNode;
}) {
  const line = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={line}
      tabIndex={-1}
      className="flex min-h-11 items-center justify-between gap-3 text-sm text-muted-foreground outline-none"
    >
      <p role="status" className="min-w-0 wrap-break-word tabular-nums">
        {habit
          ? `${habit.name}\u00A0: ${habit.value}/${habit.target} ${habit.unit ?? ""}`.trim()
          : children}
      </p>
      {habit && (
        <Button
          variant="secondary"
          size="sm"
          className="shrink-0"
          onClick={() => {
            // Le bouton disparaît : le focus reste sur la ligne.
            line.current?.focus({ preventScroll: true });
            onUndo();
          }}
        >
          Annuler
        </Button>
      )}
    </div>
  );
}
