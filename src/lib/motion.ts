import type { Transition, Variants } from "motion/react";

/** Presets de `docs/DESIGN.md` § 9.2. Aucune autre courbe dans les composants. */
export const spring = {
  /** Pressions, coches */
  tap: { type: "spring", stiffness: 500, damping: 30, mass: 0.6 },
  /** Éléments, cartes */
  ui: { type: "spring", stiffness: 380, damping: 32 },
  /** Feuilles, modales */
  sheet: { type: "spring", stiffness: 300, damping: 34 },
  /** Éclosions, jardin */
  gentle: { type: "spring", stiffness: 160, damping: 22 },
} satisfies Record<string, Transition>;

export const ease = {
  /** Fondus, transitions d'écran */
  soft: [0.22, 1, 0.36, 1],
} as const;

export const fadeUp = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: ease.soft } },
} satisfies Variants;

export const stagger = (step = 0.04) =>
  ({
    hidden: {},
    show: { transition: { staggerChildren: step } },
  }) satisfies Variants;

export const pressable = { whileTap: { scale: 0.96 }, transition: spring.tap };
