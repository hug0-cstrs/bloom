"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState } from "@/components/bloom/layout";
import { CardSkeleton, SkeletonGroup } from "@/components/bloom/skeletons";
import { Input } from "@/components/ui/input";
import { searchEntries } from "./actions";
import { EntryList, type EntryPreview } from "./entry-card";
import { MAX_QUERY } from "./logic";

const DELAY_MS = 300;

type Results = { entries: EntryPreview[]; more: boolean };

/**
 * Recherche dans tout le journal. Pendant une recherche, ses résultats remplacent `children`.
 * Les mots partent dans le corps d'une Server Action, jamais dans l'adresse : ils sont intimes.
 */
export function JournalSearch({ children }: { children: ReactNode }) {
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [results, setResults] = useState<Results | "failed" | null>(null);
  const query = text.trim().replace(/\s+/g, " ");

  useEffect(() => {
    if (!query) return;
    let active = true;
    const timer = setTimeout(async () => {
      const answer = await searchEntries({ query }).catch(() => null);
      // Une réponse en retard ne remplace pas celle des derniers mots.
      if (active) setResults(answer?.ok ? answer.data : "failed");
    }, DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  function change(value: string) {
    setText(value);
    if (value.trim() === "") setResults(null);
  }

  return (
    <>
      <search>
        <form
          className="relative mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            // Range le clavier : les résultats sont déjà là.
            field.current?.blur();
          }}
        >
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            ref={field}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            aria-label="Rechercher dans mon journal"
            placeholder="Un mot, un prénom, un rêve…"
            maxLength={MAX_QUERY}
            value={text}
            onChange={(event) => change(event.target.value)}
            className="px-12 [&::-webkit-search-cancel-button]:hidden"
          />
          {text && (
            <button
              type="button"
              aria-label="Effacer la recherche"
              onClick={() => {
                change("");
                field.current?.focus();
              }}
              className="absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-full text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <XIcon aria-hidden="true" className="size-5" />
            </button>
          )}
        </form>
      </search>
      <p role="status" className="mt-4 text-sm text-muted-foreground empty:hidden">
        {query && results && results !== "failed" && countLabel(results)}
      </p>
      {query ? <SearchResults results={results} /> : children}
    </>
  );
}

function countLabel({ entries, more }: Results): string {
  if (more) return `Les ${entries.length} pages les plus récentes. Ajoute un mot pour préciser.`;
  if (entries.length === 0) return "Aucune page trouvée";
  return entries.length === 1 ? "1 page trouvée" : `${entries.length} pages trouvées`;
}

function SearchResults({ results }: { results: Results | "failed" | null }) {
  if (results === null) {
    return (
      <SkeletonGroup className="mt-6 grid gap-4">
        <CardSkeleton />
        <CardSkeleton />
      </SkeletonGroup>
    );
  }
  if (results === "failed") {
    return (
      <p role="alert" className="mt-6">
        La recherche n&apos;a pas abouti. Réessaie dans un instant.
      </p>
    );
  }
  if (results.entries.length === 0) {
    return (
      <BloomCard className="mt-6">
        <EmptyState
          title="Rien avec ces mots"
          description="Essaie un mot plus court, ou une autre façon de le dire."
        />
      </BloomCard>
    );
  }
  return <EntryList entries={results.entries} />;
}
