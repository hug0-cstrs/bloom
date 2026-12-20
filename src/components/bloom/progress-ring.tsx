"use client";

import { cn } from "cn";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { spring } from "@/lib/motion";

const SIZE = 44;
const STROKE = 3.5;
const CIRCLE = { cx: SIZE / 2, cy: SIZE / 2, r: (SIZE - STROKE) / 2, strokeWidth: STROKE };

export function ProgressRing({
  value,
  max,
  label,
  className,
  children,
}: {
  value: number;
  max: number;
  /** Ce que mesure l'anneau, par exemple « Routine du matin ». */
  label: string;
  className?: string;
  /** Texte affiché au centre. */
  children?: ReactNode;
}) {
  const progress = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(Math.max(value, 0), max)}
      aria-valuetext={`${value} sur ${max}`}
      className={cn("relative grid size-11 shrink-0 place-items-center", className)}
    >
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        fill="none"
        aria-hidden="true"
        className="absolute inset-0 size-full -rotate-90"
      >
        <circle {...CIRCLE} className="stroke-lavender" />
        <motion.circle
          {...CIRCLE}
          strokeLinecap="round"
          className="stroke-gold"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: progress, opacity: progress > 0 ? 1 : 0 }}
          transition={spring.ui}
        />
      </svg>
      <span className="relative text-sm font-semibold tabular-nums">{children}</span>
    </div>
  );
}
