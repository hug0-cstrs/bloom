import { cn } from "cn";
import type { ReactNode } from "react";
import { SparkleIcon } from "@/components/bloom/icons";
import { Illustration, type IllustrationName } from "@/components/bloom/illustration";

type Props = {
  /** Absent pour le Mat : une étoile prend sa place. */
  number?: string;
  illustration?: IllustrationName;
  sizes: string;
  priority?: boolean;
  className?: string;
  /** Le nom, sous l'image. */
  children: ReactNode;
};

/** Carte du tarot à l'endroit : numéro, aquarelle, nom. Le texte n'est jamais dans l'image. */
export function TarotCard({ number, illustration, sizes, priority, className, children }: Props) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-2xl border border-gold bg-card p-1.5 text-center font-display text-card-foreground shadow-soft",
        className,
      )}
    >
      <span className="grid h-6 place-items-center text-sm">
        {number ?? <SparkleIcon className="size-3.5" />}
      </span>
      <span className="grid aspect-3/4 place-items-center overflow-hidden rounded-xl bg-linear-to-b from-sky/60 to-lavender">
        {illustration ? (
          <Illustration
            name={illustration}
            sizes={sizes}
            priority={priority}
            className="size-full object-cover"
          />
        ) : (
          <SparkleIcon className="size-1/4" strokeWidth={1} />
        )}
      </span>
      <span className="grid min-h-12 flex-1 place-items-center py-1 leading-tight font-medium text-balance">
        {children}
      </span>
    </div>
  );
}
