"use client";

import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { pressable, spring } from "@/lib/motion";

const LONG_PRESS = 450;
/** Au-delà, le doigt fait défiler la rangée. */
const MOVE_TOLERANCE = 10;

const LEVELS: Record<string, string> = {
  sky: "bg-sky",
  lavender: "bg-lavender",
  orchid: "bg-orchid/50",
  gold: "bg-gold/50",
};

/**
 * Pastille d'habitude. Tap : `onAdd`. Appui long ou clic droit : `onDetail`. Au clavier et
 * au lecteur d'écran, un bouton « Détail » suit la pastille.
 */
export function HabitChip({
  name,
  value,
  target,
  unit,
  color,
  icon,
  onAdd,
  onDetail,
}: {
  name: string;
  value: number;
  target: number;
  unit?: string | null;
  /** Nom de token : `sky`, `lavender`, `orchid` ou `gold`. */
  color?: string | null;
  icon: ReactNode;
  onAdd: () => void;
  onDetail: () => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const origin = useRef({ x: 0, y: 0 });
  const held = useRef(false);
  const done = value >= target;

  useEffect(() => () => clearTimeout(timer.current), []);

  const cancel = () => clearTimeout(timer.current);

  function press(event: PointerEvent) {
    held.current = false;
    if (event.button !== 0) return;
    origin.current = { x: event.clientX, y: event.clientY };
    cancel();
    timer.current = setTimeout(() => {
      held.current = true;
      onDetail();
    }, LONG_PRESS);
  }

  function move(event: PointerEvent) {
    const { x, y } = origin.current;
    if (Math.hypot(event.clientX - x, event.clientY - y) > MOVE_TOLERANCE) cancel();
  }

  return (
    <>
      <motion.button
        type="button"
        {...pressable}
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onPointerLeave={cancel}
        onTouchEnd={(event) => {
          // Le détail s'est ouvert sous le doigt : sans ceci, le relâcher cliquerait dedans.
          if (held.current) event.preventDefault();
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          cancel();
          onDetail();
        }}
        onClick={(event) => {
          // La fin d'un appui long n'est pas un tap. `detail` vaut 0 au clavier.
          if (held.current && event.detail > 0) return;
          onAdd();
        }}
        className="flex min-h-14 cursor-pointer touch-manipulation items-center gap-3 rounded-full border border-border/60 bg-card py-2 pr-5 pl-2 text-left text-card-foreground shadow-soft select-none [-webkit-touch-callout:none]"
      >
        <span
          aria-hidden="true"
          className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-muted"
        >
          <motion.span
            className={cn("absolute inset-0 origin-bottom", LEVELS[color ?? ""] ?? LEVELS.lavender)}
            initial={false}
            animate={{ scaleY: Math.min(value / target, 1) }}
            transition={spring.ui}
          />
          <motion.span
            className="relative"
            initial={false}
            animate={{ scale: done ? 0.4 : 1, opacity: done ? 0 : 1 }}
            transition={spring.tap}
          >
            {icon}
          </motion.span>
          <motion.span
            className="absolute inset-0 grid place-items-center bg-gold text-gold-foreground"
            initial={false}
            animate={{ scale: done ? 1 : 0.4, opacity: done ? 1 : 0 }}
            transition={spring.tap}
          >
            <CheckIcon strokeWidth={2} className="size-5" />
          </motion.span>
        </span>
        <span className="max-w-48 min-w-0">
          <span className="block truncate text-sm font-semibold">{name}</span>{" "}
          <span className="block text-xs text-muted-foreground tabular-nums">
            {value}/{target} {unit}
          </span>
          <span className="sr-only">{done ? "Objectif atteint" : "Ajouter 1"}</span>
        </span>
      </motion.button>
      <button
        type="button"
        aria-label={`Détail : ${name}`}
        onClick={onDetail}
        className="sr-only rounded-full bg-secondary text-sm font-semibold text-secondary-foreground focus:not-sr-only focus:px-4 focus:py-3"
      >
        Détail
      </button>
    </>
  );
}
