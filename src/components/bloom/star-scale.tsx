"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cn } from "cn";
import { motion } from "motion/react";
import { spring } from "@/lib/motion";
import { SparkleIcon } from "./icons";

const LEVELS = [1, 2, 3, 4, 5] as const;

/** Échelle de 1 à 5 étoiles. Au clavier : flèches gauche et droite. */
export function StarScale({
  value,
  onValueChange,
  label,
  className,
}: {
  value: number | null;
  onValueChange: (value: number) => void;
  /** Ce qui est évalué, par exemple « Énergie ». */
  label: string;
  className?: string;
}) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => next !== null && onValueChange(next)}
      className={cn("flex justify-between", className)}
    >
      {LEVELS.map((level) => {
        const lit = value !== null && level <= value;
        return (
          <Radio.Root
            key={level}
            value={level}
            aria-label={`${level} sur 5`}
            className="relative grid h-11 max-w-11 min-w-0 flex-1 cursor-pointer place-items-center rounded-full text-input"
          >
            <SparkleIcon />
            <motion.span
              aria-hidden="true"
              className="absolute inset-0 grid place-items-center"
              initial={false}
              animate={{ scale: lit ? 1 : 0.4, opacity: lit ? 1 : 0 }}
              transition={{ ...spring.tap, delay: lit ? level * 0.03 : 0 }}
            >
              <SparkleIcon className="fill-gold stroke-gold" />
            </motion.span>
          </Radio.Root>
        );
      })}
    </RadioGroup>
  );
}
