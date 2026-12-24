"use client";

import { cn } from "cn";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatTimeFr } from "@/lib/format-time";
import type { PlanItem, PlanKind } from "./logic";

export type OpenItem = (item: PlanItem) => void;

export const ACCENT: Record<PlanKind, string> = {
  task: "border-l-gold",
  routine: "border-l-orchid",
  reminder: "border-l-accent",
};

const ITEM =
  "relative block min-w-0 flex-1 rounded-2xl border border-l-4 border-border/60 bg-background/40 px-3 py-2.5 text-left";

/** Déroulé compact d'une journée : accueil sur ordinateur et vue Semaine. */
export function PlanList({ items, onOpen }: { items: PlanItem[]; onOpen: OpenItem }) {
  return (
    <ol className="mt-4 space-y-3">
      {items.map((item) => (
        <li key={item.id} className="flex gap-3">
          <PlanTime time={item.time} className="w-14 pt-3" />
          <PlanAction
            item={item}
            onOpen={onOpen}
            className={cn(ITEM, ACCENT[item.kind], "transition-colors hover:bg-muted/60")}
          >
            <PlanText item={item} />
          </PlanAction>
        </li>
      ))}
    </ol>
  );
}

/** Toucher un élément : sa feuille pour une tâche ou un rappel, son écran pour une routine. */
export function PlanAction({
  item,
  onOpen,
  className,
  children,
}: {
  item: PlanItem;
  onOpen: OpenItem;
  className: string;
  children: ReactNode;
}) {
  if (item.link) {
    return (
      <Link href={item.link.href} className={className}>
        <span className="sr-only">{item.link.verb} : </span>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={() => onOpen(item)} className={className}>
      <span className="sr-only">Modifier : </span>
      {children}
    </button>
  );
}

export function PlanTime({ time, className }: { time: string | null; className?: string }) {
  return (
    <span className={cn("shrink-0 text-sm text-muted-foreground tabular-nums", className)}>
      {time ? formatTimeFr(time) : <span className="sr-only">Sans horaire</span>}
    </span>
  );
}

function PlanText({ item }: { item: PlanItem }) {
  return (
    <>
      <span
        className={cn(
          "block text-sm font-semibold wrap-break-word",
          item.done && "text-muted-foreground line-through",
        )}
      >
        {item.title}
      </span>
      <span className="block text-xs text-muted-foreground">
        {item.detail}
        {item.done && <span className="sr-only">, accomplie</span>}
      </span>
    </>
  );
}
