"use client";

import { cn } from "cn";
import { CheckIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { useRef, type ReactNode } from "react";

/** Distance, ou élan, à partir desquels le geste compte. */
const DISTANCE = 96;
const VELOCITY = 600;

/**
 * Glisser vers la droite pour cocher, vers la gauche pour supprimer. Ce n'est qu'un raccourci :
 * la case et la feuille de la tâche font la même chose au toucher et au clavier.
 */
export function SwipeRow({
  done,
  onToggle,
  onRemove,
  className,
  children,
}: {
  done: boolean;
  onToggle: () => void;
  onRemove: () => void;
  className?: string;
  children: ReactNode;
}) {
  const x = useMotionValue(0);
  const check = useTransform(x, [0, DISTANCE], [0, 1]);
  const remove = useTransform(x, [-DISTANCE, 0], [1, 0]);
  const dragged = useRef(false);
  const Icon = done ? Undo2Icon : CheckIcon;

  function end(_: unknown, { offset, velocity }: PanInfo) {
    const reached = Math.abs(offset.x) >= DISTANCE || Math.abs(velocity.x) >= VELOCITY;
    // L'élan doit aller dans le sens du geste : revenir en arrière annule.
    if (!reached || offset.x * velocity.x < 0) return;
    if (offset.x > 0) onToggle();
    else onRemove();
  }

  return (
    <div className={cn("relative min-w-0", className)}>
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-between overflow-hidden rounded-3xl px-6"
      >
        <motion.span style={{ opacity: check }} className="text-foreground">
          <Icon className="size-6" />
        </motion.span>
        <motion.span style={{ opacity: remove }} className="text-destructive">
          <Trash2Icon className="size-6" />
        </motion.span>
      </div>
      <motion.div
        drag="x"
        dragDirectionLock
        dragSnapToOrigin
        dragConstraints={{ left: -DISTANCE * 1.5, right: DISTANCE * 1.5 }}
        dragElastic={0.15}
        style={{ x }}
        onPointerDownCapture={() => {
          dragged.current = false;
        }}
        onDragStart={() => {
          dragged.current = true;
        }}
        onDragEnd={end}
        onClickCapture={(event) => {
          // Le relâcher d'un geste n'ouvre pas la tâche et ne coche pas la case.
          if (!dragged.current || event.detail === 0) return;
          event.preventDefault();
          event.stopPropagation();
        }}
        className="relative"
      >
        {children}
      </motion.div>
    </div>
  );
}
