import { cn } from "cn";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { BloomCard } from "./card";

/** Annonce un seul « Chargement » pour tout un groupe de squelettes. */
export function SkeletonGroup({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">Chargement…</span>
      <div aria-hidden="true" className="contents">
        {children}
      </div>
    </div>
  );
}

const WIDTHS = ["w-full", "w-5/6", "w-2/3"];

/** Carte avec un titre et quelques lignes de texte. */
export function CardSkeleton({ lines = 2, className }: { lines?: number; className?: string }) {
  return (
    <BloomCard className={cn("space-y-4", className)}>
      <Skeleton className="h-6 w-2/5" />
      <div className="space-y-3">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className={cn("h-4", WIDTHS[i % WIDTHS.length])} />
        ))}
      </div>
    </BloomCard>
  );
}

/** Carte avec des lignes à cocher : priorités, habitudes, étapes. */
export function ChecklistSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <BloomCard className={cn("space-y-5", className)}>
      <Skeleton className="h-6 w-2/5" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-6 shrink-0" />
          <Skeleton className={cn("h-4", WIDTHS[i % WIDTHS.length])} />
        </div>
      ))}
    </BloomCard>
  );
}
