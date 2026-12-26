"use client";

import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { pressable, spring } from "@/lib/motion";
import { HOLDABLE, useLongPress } from "@/lib/use-long-press";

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
  const press = useLongPress({ onTap: onAdd, onHold: onDetail });
  const done = value >= target;

  return (
    <>
      <motion.button
        type="button"
        {...pressable}
        {...press}
        className={cn(
          "flex min-h-14 cursor-pointer items-center gap-3 rounded-full border border-border/60 bg-card py-2 pr-5 pl-2 text-left text-card-foreground shadow-soft",
          HOLDABLE,
        )}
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
