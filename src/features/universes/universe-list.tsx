"use client";

import { cn } from "cn";
import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BloomCard } from "@/components/bloom/card";
import { Illustration } from "@/components/bloom/illustration";
import { EmptyState } from "@/components/bloom/layout";
import { Button } from "@/components/ui/button";
import { ACCENTS, universeDetail } from "./look";
import type { UniverseSummary } from "./queries";
import type { UniverseInput } from "./schemas";
import { UniverseSheet } from "./universe-sheet";

const BLANK: UniverseInput = {
  id: null,
  name: "",
  tagline: "",
  accent: "lavender",
  illustration: "routine-matin",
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
            description="Rassemble au même endroit les routines et les habitudes d'une même envie."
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
  const { id, name, tagline, accent, illustration, routines, habits } = universe;
  return (
    <li className="relative flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card text-card-foreground shadow-soft transition-[scale] duration-200 ease-soft active:scale-98">
      <Illustration
        name={illustration}
        priority={priority}
        sizes="(min-width: 480px) 480px, 100vw"
        className="aspect-2/1 w-full mask-b-from-65% mask-b-to-100% object-cover"
      />
      <div className="flex flex-1 flex-col items-start px-5 pt-1 pb-5">
        <h2 className="font-display text-2xl/8 wrap-anywhere">
          {/* Le lien couvre toute la carte, le titre reste un titre. */}
          <Link
            href={`/univers/${id}`}
            className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          >
            {name}
          </Link>
        </h2>
        {tagline && <p className="mt-0.5 wrap-anywhere text-muted-foreground">{tagline}</p>}
        <p className={cn("mt-4 rounded-full px-3 py-1 text-sm font-medium", ACCENTS[accent])}>
          {universeDetail(routines, habits)}
        </p>
      </div>
    </li>
  );
}
