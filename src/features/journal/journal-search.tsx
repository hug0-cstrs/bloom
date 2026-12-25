"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState } from "@/components/bloom/layout";
import { CardSkeleton, SkeletonGroup } from "@/components/bloom/skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { keywordEntries, searchEntries } from "./actions";
import { EntryList, type EntryPreview } from "./entry-card";
import { ShowKeyword } from "./keyword-buttons";
import { MAX_QUERY } from "./logic";

const DELAY_MS = 300;

type Results = { entries: EntryPreview[]; more: boolean };

/**
 * Recherche dans tout le journal, par mots ou par mot-clé. Ses résultats remplacent `children`.
 * Les mots partent dans le corps d'une Server Action, jamais dans l'adresse : ils sont intimes.
 */
export function JournalSearch({ children }: { children: ReactNode }) {
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [keyword, setKeyword] = useState<string | null>(null);
  const [results, setResults] = useState<Results | "failed" | null>(null);
  const query = text.trim().replace(/\s+/g, " ");

  useEffect(() => {
    if (!query && !keyword) return;
    let active = true;
    const search = () => (keyword ? keywordEntries({ keyword }) : searchEntries({ query }));
    const timer = setTimeout(
      async () => {
        const answer = await search().catch(() => null);
        // Une réponse en retard ne remplace pas celle des derniers mots.
        if (active) setResults(answer?.ok ? answer.data : "failed");
      },
      keyword ? 0 : DELAY_MS,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, keyword]);

  // Le bouton touché a disparu avec la liste : la lecture reprend au titre des résultats.
  useEffect(() => {
    if (keyword) heading.current?.focus();
  }, [keyword]);

  function change(value: string) {
    setText(value);
    setKeyword(null);
    if (keyword || value.trim() === "") setResults(null);
  }

  function show(next: string) {
    // Déjà affiché : le résultat reste.
    if (next === keyword) return heading.current?.focus();
    setText("");
    setResults(null);
    setKeyword(next);
  }

  return (
    <ShowKeyword value={show}>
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
      {keyword && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 ref={heading} tabIndex={-1} className="type-section wrap-anywhere outline-none">
            Mot-clé : {keyword}
          </h2>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              change("");
              list.current?.focus();
            }}
          >
            Toutes les pages
          </Button>
        </div>
      )}
      <p role="status" className="mt-4 text-sm text-muted-foreground empty:hidden">
        {(query || keyword) && results && results !== "failed" && countLabel(results, !keyword)}
      </p>
      <div ref={list} tabIndex={-1} className="outline-none">
        {query || keyword ? <SearchResults results={results} /> : children}
      </div>
    </ShowKeyword>
  );
}

function countLabel({ entries, more }: Results, canNarrow: boolean): string {
  if (more) {
    const latest = `Les ${entries.length} pages les plus récentes.`;
    return canNarrow ? `${latest} Ajoute un mot pour préciser.` : latest;
  }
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
