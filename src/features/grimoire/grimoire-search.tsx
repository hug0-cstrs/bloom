"use client";

import { useDeferredValue, useState, type ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState } from "@/components/bloom/layout";
import { SearchField } from "@/components/bloom/search-field";
import { PageList } from "./page-list";
import { searchPages, type FoundPage } from "./search";

/** Recherche dans les fiches, sans attendre le réseau. Ses résultats remplacent `children`. */
export function GrimoireSearch({ pages, children }: { pages: FoundPage[]; children: ReactNode }) {
  const [text, setText] = useState("");
  const query = useDeferredValue(text.trim());
  const found = searchPages(pages, query);

  return (
    <>
      <SearchField
        label="Rechercher dans le grimoire"
        placeholder="Une pierre, une couleur, une envie…"
        maxLength={60}
        value={text}
        onChange={setText}
        className="mt-0"
      />
      <p role="status" className="mt-4 text-sm text-muted-foreground empty:hidden">
        {query &&
          (found.length > 1
            ? `${found.length} fiches trouvées`
            : found.length === 1
              ? "1 fiche trouvée"
              : "Aucune fiche trouvée")}
      </p>
      {!query ? (
        children
      ) : found.length > 0 ? (
        <section aria-label="Résultats" className="mt-4">
          <PageList pages={found} heading="h2" />
        </section>
      ) : (
        <BloomCard className="mt-4">
          <EmptyState
            title="Rien avec ces mots"
            description="Essaie un mot plus court, une couleur ou une ambiance."
          />
        </BloomCard>
      )}
    </>
  );
}
