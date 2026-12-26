"use client";

import { ImagePlusIcon } from "lucide-react";
import Link from "next/link";
import type { Choice } from "@/components/bloom/choice-list";
import { buttonVariants } from "@/components/ui/button";
import { wallHref, type Inspiration } from "./images";
import { InspirationGrid, toTile } from "./inspiration-grid";
import { useWall } from "./use-wall";
import { WallLayers, WallNotice } from "./wall";

/** Les dernières seulement : le mur complet, filtré, est à un geste. */
const SHOWN = 6;

/** Section « Mes inspirations » de la page d'un univers. */
export function UniverseInspirations({
  universe,
  inspirations,
  universes,
}: {
  universe: string;
  /** Celles de cet univers. */
  inspirations: Inspiration[];
  universes: Choice[];
}) {
  const wall = useWall(inspirations);
  const count = wall.items.length;
  return (
    <section aria-labelledby="univers-inspirations">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 id="univers-inspirations" className="font-sans type-overline">
          Mes inspirations
        </h2>
        {count > 0 && (
          <Link
            href={wallHref(universe)}
            aria-label="Tout voir : Mes inspirations"
            className="relative rounded-full text-sm/7 font-semibold underline-offset-4 after:absolute after:-inset-x-3 after:-inset-y-2 hover:underline"
          >
            Tout voir
          </Link>
        )}
      </div>
      <WallNotice wall={wall} />
      {count > 0 ? (
        <div className="mt-1">
          <InspirationGrid
            tiles={wall.items.slice(0, SHOWN).map((item) => toTile(item))}
            onOpen={({ id }) => wall.open(id, wall.items)}
            onHold={({ id }) => wall.hold(id)}
          />
        </div>
      ) : (
        <Link
          href={wallHref(universe)}
          className={buttonVariants({ variant: "outline", className: "mt-1 bg-card" })}
        >
          <ImagePlusIcon aria-hidden="true" strokeWidth={1.75} />
          Ajouter des inspirations
        </Link>
      )}
      <WallLayers wall={wall} universes={universes} />
    </section>
  );
}
