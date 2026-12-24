"use client";

import { Checkbox } from "@base-ui/react/checkbox";
import { cn } from "cn";
import { motion, PresenceContext, useReducedMotion } from "motion/react";
import { useState } from "react";
import { ease, spring } from "@/lib/motion";

const PETALS = Array.from({ length: 6 }, (_, i) => {
  const angle = (i / 6) * 2 * Math.PI - Math.PI / 2;
  return { x: Math.cos(angle) * 22, y: Math.sin(angle) * 22, rotate: i * 60 };
});

type CheckCircleProps = Omit<
  Checkbox.Root.Props,
  "children" | "checked" | "onCheckedChange" | "className"
> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
};

/**
 * Case ronde. Donne-lui un nom accessible : `aria-label`, `aria-labelledby`,
 * ou un `<label>` autour de la case et de son texte.
 *
 * `PresenceContext` : Next garde en mémoire les écrans quittés. Dans une liste
 * `<AnimatePresence initial={false}>`, Motion n'appliquerait pas au retour une coche faite
 * ailleurs. La case s'isole donc de la liste qui la contient.
 */
export function CheckCircle({ checked, onCheckedChange, className, ...props }: CheckCircleProps) {
  const reducedMotion = useReducedMotion();
  // Compte les coches faites ici : pas de pétales au chargement d'une liste déjà cochée.
  const [bursts, setBursts] = useState(0);

  return (
    <Checkbox.Root
      checked={checked}
      onCheckedChange={(next) => {
        if (next && !reducedMotion) setBursts((n) => n + 1);
        onCheckedChange(next);
      }}
      className={cn(
        "relative inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-input bg-card text-gold-foreground after:absolute after:-inset-3 data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <PresenceContext.Provider value={null}>
        <motion.span
          aria-hidden="true"
          className="absolute -inset-[1.5px] rounded-full bg-gold"
          initial={false}
          animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={spring.tap}
        />
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="relative size-full">
          <motion.path
            d="m7.5 12.5 3 3 6-6.5"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
            transition={{ duration: 0.24, ease: ease.soft, delay: checked ? 0.08 : 0 }}
          />
        </svg>
        {bursts > 0 && checked && (
          <span key={bursts} aria-hidden="true" className="pointer-events-none absolute inset-0">
            {PETALS.map((petal) => (
              <motion.span
                key={petal.rotate}
                className="absolute top-1/2 left-1/2 -mt-1 -ml-0.5 h-2 w-1 rounded-full bg-gold"
                initial={{ x: 0, y: 0, scale: 0.4, opacity: 1, rotate: petal.rotate }}
                animate={{ x: petal.x, y: petal.y, scale: 1, opacity: 0 }}
                transition={{ duration: 0.6, ease: ease.soft }}
              />
            ))}
          </span>
        )}
      </PresenceContext.Provider>
    </Checkbox.Root>
  );
}
