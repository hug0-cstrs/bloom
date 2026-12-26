import { cn } from "cn";
import { SparkleIcon, StarIcon } from "lucide-react";
import { useCallback } from "react";
import { ImageTile, type TileStatus } from "@/components/bloom/image-tile";
import { Button } from "@/components/ui/button";
import { HOLDABLE, useLongPress } from "@/lib/use-long-press";
import {
  imageUrl,
  quoted,
  quoteRatio,
  tileRatio,
  toColumns,
  type Inspiration,
  type InspirationQuote,
} from "./images";

export type Tile = { id: string; ratio: number } & (
  | { kind: "image"; src: string | null; status: TileStatus; favorite: boolean }
  | { kind: "quote"; item: InspirationQuote }
);

/** `preview` : l'aperçu déjà affiché reste en place, rien ne clignote après l'envoi. */
export function toTile(item: Inspiration, preview?: string | null): Tile {
  const { id, favorite } = item;
  if (item.kind === "quote") return { kind: "quote", id, ratio: quoteRatio(item), item };
  return {
    kind: "image",
    id,
    src: preview ?? imageUrl(id, "vignette"),
    ratio: tileRatio(item.width / item.height),
    status: "saved",
    favorite,
  };
}

type GridTools = {
  onOpen: (tile: Tile) => void;
  onHold: (tile: Tile) => void;
  /** Pour les images en route seulement. */
  onRetry?: () => void;
  onAbandon?: (id: string) => void;
};

const NOTHING = () => undefined;

/** Deux grilles, dont une seule affichée : la mise en page ne dépend d'aucun script. */
export function InspirationGrid({ tiles, ...tools }: GridTools & { tiles: Tile[] }) {
  return (
    <>
      <Columns count={2} className="flex gap-4 lg:hidden" tiles={tiles} {...tools} />
      <Columns count={4} className="hidden gap-5 lg:flex" tiles={tiles} {...tools} />
    </>
  );
}

function Columns({
  tiles,
  count,
  className,
  onOpen,
  onHold,
  onRetry = NOTHING,
  onAbandon = NOTHING,
}: GridTools & { tiles: Tile[]; count: number; className: string }) {
  const images = tiles.filter(({ kind }) => kind === "image");
  const numbers = new Map(images.map(({ id }, index) => [id, index + 1]));
  return (
    <div className={className}>
      {toColumns(tiles, count).map((column, index) => (
        <ul key={index} className="flex min-w-0 flex-1 flex-col gap-4 lg:gap-5">
          {column.map((tile) =>
            tile.kind === "quote" ? (
              <li key={tile.id}>
                <QuoteTile item={tile.item} onOpen={() => onOpen(tile)} />
              </li>
            ) : (
              <li key={tile.id} className="relative" style={{ aspectRatio: tile.ratio }}>
                <ImageTile
                  src={tile.src}
                  status={tile.status}
                  noun="image"
                  number={numbers.get(tile.id)!}
                  lazy
                  favorite={tile.favorite}
                  onOpen={() => onOpen(tile)}
                  onHold={() => onHold(tile)}
                  onRetry={onRetry}
                  onAbandon={() => onAbandon(tile.id)}
                />
              </li>
            ),
          )}
        </ul>
      ))}
    </div>
  );
}

const TONES = ["from-lavender to-card", "from-sky to-lavender"];

function QuoteTile({ item, onOpen }: { item: InspirationQuote; onOpen: () => void }) {
  const press = useLongPress({ onTap: onOpen, onHold: onOpen });
  const Mark = item.favorite ? StarIcon : SparkleIcon;
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      {...press}
      className={cn(
        "block w-full rounded-2xl border border-border/60 bg-linear-to-br p-4 text-left text-foreground shadow-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
        // Toujours la même teinte pour la même citation.
        TONES[item.id.charCodeAt(0) % TONES.length],
        HOLDABLE,
      )}
    >
      <Mark aria-hidden="true" className="mb-2 size-4 fill-gold text-gold" />
      <span className="block font-display text-lg/7 wrap-anywhere whitespace-pre-line italic">
        {quoted(item.quote)}
      </span>
      {item.author && (
        <span className="mt-2 block text-xs wrap-anywhere text-muted-foreground">
          {item.author}
        </span>
      )}
      {item.favorite && <span className="sr-only">Favorite</span>}
    </button>
  );
}

/** Montre la suite avant que la fin n'arrive à l'écran. Le bouton reste là pour le clavier. */
export function More({ onMore }: { onMore: () => void }) {
  const watch = useCallback(
    (button: HTMLButtonElement | null) => {
      if (!button) return;
      const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && onMore(), {
        rootMargin: "800px",
      });
      observer.observe(button);
      return () => observer.disconnect();
    },
    [onMore],
  );
  return (
    <div className="mt-6 text-center">
      <Button ref={watch} variant="secondary" onClick={onMore}>
        Voir la suite
      </Button>
    </div>
  );
}
