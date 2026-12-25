"use client";

import { cn } from "cn";
import { createContext, use } from "react";
import { Button } from "@/components/ui/button";

/** Montre les pages d'un mot-clé. Fourni par `JournalSearch`, jamais par une adresse. */
export const ShowKeyword = createContext<(keyword: string) => void>(() => undefined);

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
            className="max-w-full"
            onClick={() => show(keyword)}
          >
            <span className="truncate">{keyword}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
