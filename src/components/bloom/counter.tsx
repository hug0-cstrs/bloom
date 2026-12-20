"use client";

import { cn } from "cn";
import { MinusIcon, PlusIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { spring } from "@/lib/motion";

const digit = {
  enter: (direction: number) => ({ y: direction * 14, opacity: 0 }),
  center: { y: 0, opacity: 1 },
  exit: (direction: number) => ({ y: direction * -14, opacity: 0 }),
};

/** Compteur − / ＋ avec un chiffre qui défile. */
export function Counter({
  value,
  onValueChange,
  label,
  decreaseLabel,
  increaseLabel,
  goal,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  className,
}: {
  value: number;
  onValueChange: (value: number) => void;
  /** Ce qui est compté, par exemple « Hydratation ». */
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
  goal?: number;
  min?: number;
  max?: number;
  className?: string;
}) {
  const [direction, setDirection] = useState(1);

  const step = (delta: 1 | -1) => {
    setDirection(delta);
    onValueChange(Math.min(Math.max(value + delta, min), max));
  };

  return (
    <div
      role="group"
      aria-label={label}
      className={cn("flex items-center justify-between gap-4", className)}
    >
      <Button
        variant="outline"
        size="icon"
        aria-label={decreaseLabel}
        // `aria-disabled` garde le focus clavier sur le bouton une fois la limite atteinte.
        aria-disabled={value <= min}
        onClick={() => value > min && step(-1)}
        className="aria-disabled:opacity-40"
      >
        <MinusIcon strokeWidth={1.5} />
      </Button>
      <p className="flex items-baseline gap-0.5 type-section tabular-nums">
        <span aria-live="polite" className="sr-only">
          {goal === undefined ? value : `${value} sur ${goal}`}
        </span>
        <span aria-hidden="true" className="relative inline-grid">
          <AnimatePresence initial={false} mode="popLayout" custom={direction}>
            <motion.span
              key={value}
              custom={direction}
              variants={digit}
              initial="enter"
              animate="center"
              exit="exit"
              transition={spring.ui}
            >
              {value}
            </motion.span>
          </AnimatePresence>
        </span>
        {goal !== undefined && (
          <span
            aria-hidden="true"
            className="font-sans text-base font-normal text-muted-foreground"
          >
            /{goal}
          </span>
        )}
      </p>
      <Button
        size="icon"
        aria-label={increaseLabel}
        aria-disabled={value >= max}
        onClick={() => value < max && step(1)}
        className="bg-sky text-foreground hover:bg-sky/80 aria-disabled:opacity-40"
      >
        <PlusIcon strokeWidth={1.5} />
      </Button>
    </div>
  );
}
