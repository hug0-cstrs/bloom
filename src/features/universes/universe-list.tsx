"use client";

import { cn } from "cn";
import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState } from "@/components/bloom/layout";
import { Button } from "@/components/ui/button";
import { imageUrl } from "@/features/inspiration/images";
import { ACCENTS, universeDetail } from "./look";
import type { UniverseSummary } from "./queries";
import type { UniverseDraft } from "./schemas";
import { UniversePicture } from "./universe-picture";
import { UniverseSheet } from "./universe-sheet";

const BLANK: UniverseDraft = {
  id: null,
  name: "",
  tagline: "",
  accent: "lavender",
  illustration: "routine-matin",
  cover: null,
};

/** Les univers, et la feuille qui en crée un. Chacun se modifie depuis sa page. */
export function UniverseList({ universes }: { universes: UniverseSummary[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {universes.length > 0 ? (
        <ul className="grid gap-4 lg:grid-cols-2">
          {universes.map((universe, index) => (
            <UniverseCard
              key={universe.id}
              universe={universe}
              // Les deux premières cartes sont visibles dès l'ouverture.
              priority={index < 2}
            />
          ))}
        </ul>
      ) : (
        <BloomCard>
          <EmptyState
            title="Ton premier univers t'attend"
            description="Rassemble au même endroit les routines, les habitudes et les images d'une même envie."
            illustration="jardin-fleurs"
          />
        </BloomCard>
      )}
      <Button
        variant="outline"
        size="lg"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="mt-8 w-full"
      >
        <PlusIcon aria-hidden="true" />
        Créer un univers
      </Button>
      <UniverseSheet open={open} onOpenChange={setOpen} universe={BLANK} />
    </>
  );
}

function UniverseCard({ universe, priority }: { universe: UniverseSummary; priority: boolean }) {
  const { id, name, tagline, accent, illustration, cover, latest } = universe;
  return (
    <li className="relative flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card text-card-foreground shadow-soft transition-[scale] duration-200 ease-soft active:scale-98">
      <UniversePicture
        cover={cover}
        illustration={illustration}
        priority={priority}
        className="aspect-2/1 w-full mask-b-from-65% mask-b-to-100% object-cover"
      />
      <div className="flex flex-1 flex-col items-start px-5 pt-1 pb-5">
        <div className="flex w-full items-start justify-between gap-4">
          <h2 className="min-w-0 font-display text-2xl/8 wrap-anywhere">
            {/* Le lien couvre toute la carte, le titre reste un titre. */}
            <Link
              href={`/univers/${id}`}
              className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {name}
            </Link>
          </h2>
          {latest.length > 0 && (
            <div aria-hidden="true" className="flex shrink-0 -space-x-2">
              {latest.map((image) => (
                // eslint-disable-next-line @next/next/no-img-element -- privée, déjà réduite : l'optimiseur n'a pas la session.
                <img
                  key={image}
                  src={imageUrl(image, "vignette")}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="size-8 rounded-full border-2 border-card bg-muted object-cover"
                />
              ))}
            </div>
          )}
        </div>
        {tagline && <p className="mt-0.5 wrap-anywhere text-muted-foreground">{tagline}</p>}
        <p className={cn("mt-4 rounded-full px-3 py-1 text-sm font-medium", ACCENTS[accent])}>
          {universeDetail(universe.routines, universe.habits, universe.inspirations)}
        </p>
      </div>
    </li>
  );
}
