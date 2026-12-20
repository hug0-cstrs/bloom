import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type { ComponentProps } from "react";

const cardVariants = cva("rounded-3xl p-5", {
  variants: {
    variant: {
      solid: "border border-border/60 bg-card text-card-foreground shadow-soft",
      /** Sur une illustration. 3 surfaces en verre visibles au maximum. */
      glass: "bg-glass text-card-foreground shadow-soft backdrop-blur-xl",
      sky: "bg-sky text-foreground",
      lavender: "bg-lavender text-foreground",
      gold: "bg-gold text-gold-foreground",
      orchid: "bg-orchid text-orchid-foreground",
    },
  },
  defaultVariants: { variant: "solid" },
});

export function BloomCard({
  variant,
  className,
  ...props
}: ComponentProps<"div"> & VariantProps<typeof cardVariants>) {
  return <div className={cn(cardVariants({ variant }), className)} {...props} />;
}
