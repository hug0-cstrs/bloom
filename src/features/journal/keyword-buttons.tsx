"use client";

import { cn } from "cn";
import { createContext, use } from "react";
import { Button } from "@/components/ui/button";

/** Montre les pages d'un mot-clé. Fourni par `JournalSearch`, jamais par une adresse. */
export const ShowKeyword = createContext<(keyword: string) => void>(() => undefined);

/** Aplat bien visible sur les cartes et sur la page, dans les trois thèmes. */
export const KEYWORD_COLORS = "bg-orchid text-orchid-foreground";

export function KeywordButtons({
  keywords,
  label,
  className,
}: {
  keywords: string[];
  label: string;
  className?: string;
}) {
  const show = use(ShowKeyword);
  return (
    <ul aria-label={label} className={cn("flex gap-2.5", className)}>
      {keywords.map((keyword) => (
        <li key={keyword} className="max-w-full shrink-0">
          <Button
            variant="secondary"
            size="sm"
            className={cn(
              KEYWORD_COLORS,
              "max-w-full hover:bg-[color-mix(in_oklch,var(--orchid),var(--foreground)_8%)]",
            )}
            onClick={() => show(keyword)}
          >
            <span className="truncate">{keyword}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
