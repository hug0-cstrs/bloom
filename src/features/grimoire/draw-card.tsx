import { cn } from "cn";
import type { ComponentProps } from "react";
import { CompassIcon } from "@/components/bloom/icons";

/** Panneau du tirage et du ciel : une nuit bordée d'or, la même dans les trois thèmes. */
export function NightPanel({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-theme="nuit-etoilee"
      className={cn(
        "rounded-3xl border border-gold/60 bg-linear-to-br from-card from-40% to-lavender p-5 text-foreground shadow-soft",
        className,
      )}
      {...props}
    />
  );
}

/** Le dos des cartes, à la taille de ce qui l'entoure. */
export function CardBack({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid size-full place-items-center rounded-2xl border border-gold bg-linear-to-br from-card to-lavender p-1.5 text-gold shadow-soft",
        className,
      )}
    >
      <span className="grid size-full place-items-center rounded-xl border border-gold/40">
        <CompassIcon className="h-auto w-2/5" strokeWidth={0.75} />
      </span>
    </span>
  );
}
