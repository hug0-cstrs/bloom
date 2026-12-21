"use client";

import { motion } from "motion/react";
import { ease, spring } from "@/lib/motion";

/** Au-delà, la constellation garde sa taille : le nombre de jours dit le reste. */
const MAX_STARS = 14;

/** Écart entre deux étoiles : une petite série reste groupée, au centre. */
const GAP = 24;

/** Positions en vague douce, d'une étoile à l'autre. */
const point = (index: number, count: number) => ({
  x: 100 + (index - (count - 1) / 2) * GAP,
  y: 22 + Math.sin(index * 1.7) * 11 + (index % 3 === 1 ? -5 : 0),
});

/** Série en constellation : les étoiles s'allument une à une, reliées par un trait fin. */
export function Constellation({ days }: { days: number }) {
  const count = Math.min(Math.max(days, 2), MAX_STARS);
  const points = Array.from({ length: count }, (_, index) => point(index, count));
  return (
    <svg viewBox="0 0 200 44" aria-hidden="true" className="h-14 w-full overflow-visible">
      <motion.polyline
        points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
        className="fill-none stroke-gold/50"
        strokeWidth="1"
        strokeLinejoin="round"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: count * 0.06, duration: 0.4, ease: ease.soft }}
      />
      {points.map(({ x, y }, index) => (
        <motion.circle
          key={index}
          cx={x}
          cy={y}
          r={index === count - 1 ? 3.2 : 2.2}
          className="fill-gold"
          style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ ...spring.tap, delay: index * 0.06 }}
        />
      ))}
    </svg>
  );
}
