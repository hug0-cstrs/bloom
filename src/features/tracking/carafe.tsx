"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { spring } from "@/lib/motion";

const OUTLINE =
  "M22 8h20v10c0 4 12 12 12 30v20c0 7-5 11-12 11H22c-7 0-12-4-12-11V48c0-18 12-26 12-30z";

/** Carafe : le niveau monte avec les verres (`scaleY` sur un calque masqué). */
export function Carafe({ level }: { level: number }) {
  const clip = useId();
  const fill = Math.min(Math.max(level, 0), 1);
  return (
    <svg viewBox="0 0 64 84" aria-hidden="true" className="h-24 w-auto">
      <defs>
        <clipPath id={clip}>
          <path d={OUTLINE} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect x="0" y="0" width="64" height="84" className="fill-card" />
        <motion.rect
          x="0"
          y="22"
          width="64"
          height="62"
          className="fill-sky"
          style={{ originY: 1, transformBox: "fill-box" }}
          initial={false}
          animate={{ scaleY: fill }}
          transition={spring.gentle}
        />
      </g>
      <path
        d={OUTLINE}
        className="fill-none stroke-foreground"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M50 14l2-3m2 5l3-1"
        className="stroke-gold"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
