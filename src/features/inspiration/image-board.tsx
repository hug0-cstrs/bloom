"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { BloomCard } from "@/components/bloom/card";
import { ImagePicker } from "@/components/bloom/image-picker";
import { ImageTile, type TileStatus } from "@/components/bloom/image-tile";
import { ImageViewer } from "@/components/bloom/image-viewer";
import { EmptyState } from "@/components/bloom/layout";
import { Button } from "@/components/ui/button";
import { useUploads } from "@/lib/images/use-uploads";
import { useRemoval } from "@/lib/use-removal";
import { deleteInspiration, restoreImage } from "./actions";
import {
  IMAGES_URL,
  imageUrl,
  MAX_INSPIRATIONS,
  tileRatio,
  toColumns,
  type InspirationImage,
} from "./images";

type Tile = { id: string; src: string | null; ratio: number; status: TileStatus };

/** Images montrées d'abord, puis à chaque fois que la fin de la grille approche. */
const BATCH = 24;

export function ImageBoard({ images }: { images: InspirationImage[] }) {
  const { uploads, add, retry, forget } = useUploads({ endpoint: IMAGES_URL, noun: "image" });
  const { removed, pending, remove, undo } = useRemoval<InspirationImage>({
    onRemove: ({ id }) => deleteInspiration({ id }),
    onRestore: restoreImage,
  });
  const [shown, setShown] = useState(BATCH);
  const [opened, setOpened] = useState<string | null>(null);

  const saved = new Set(images.map(({ id }) => id));
  const previews = new Map(uploads.map(({ id, preview }) => [id, preview]));
  const waiting = uploads.filter(({ id }) => !saved.has(id));
  const tiles: Tile[] = [
    // La dernière choisie en premier, comme une fois enregistrées : rien ne change de place.
    ...waiting.toReversed().map(({ id, preview, ratio, status }) => ({
      id,
      src: preview,
      ratio,
      status: status === "failed" ? ("failed" as const) : ("sending" as const),
    })),
    ...images.map(({ id, width, height }) => ({
      id,
      src: previews.get(id) ?? imageUrl(id, "vignette"),
      ratio: width / height,
      status: "saved" as const,
    })),
  ];
  const sending = waiting.filter(({ status }) => status !== "failed").length;
  const visible = tiles.slice(0, shown);

  function pick(files: File[]) {
    const places = Math.max(0, MAX_INSPIRATIONS - tiles.length);
    if (files.length > places) toast.error(`${MAX_INSPIRATIONS} inspirations au plus.`);
    void add(files.slice(0, places));
  }

  const picker = <ImagePicker noun="image" label="Ajouter des images" onPick={pick} />;

  return (
    <>
      {/* Reste en haut de l'écran : on supprime souvent au milieu d'une longue grille. */}
      <div className="sticky top-0 z-10 pt-safe-2 empty:hidden">
        {(sending > 0 || removed) && (
          <div className="mb-4 flex min-h-13 items-center justify-between gap-3 rounded-full border border-border/60 bg-card py-1 pr-2 pl-5 text-sm shadow-soft">
            <p aria-hidden="true">
              {sending > 0
                ? sending === 1
                  ? "Envoi de l'image…"
                  : `Envoi de ${sending} images…`
                : "Image supprimée."}
            </p>
            {removed && sending === 0 && (
              <Button variant="secondary" size="sm" disabled={pending} onClick={undo}>
                Annuler
              </Button>
            )}
          </div>
        )}
      </div>
      <p role="status" className="sr-only">
        {sending > 0 ? "Envoi en cours" : removed && "Image supprimée."}
      </p>

      {tiles.length === 0 ? (
        <BloomCard>
          <EmptyState
            title="Tes images à rêver"
            description="Une lumière, une tenue, un coin de maison : garde ici ce qui te fait envie."
            illustration="inspiration-coiffeuse"
            action={<div className="flex items-center gap-3">{picker}</div>}
          />
        </BloomCard>
      ) : (
        <section aria-label="Mes images">
          <div className="mb-5 flex items-center gap-3">{picker}</div>
          {/* Deux grilles, dont une seule affichée : la mise en page ne dépend d'aucun script. */}
          <Columns
            count={2}
            className="flex gap-4 lg:hidden"
            tiles={visible}
            {...{ retry, forget }}
            onOpen={setOpened}
          />
          <Columns
            count={4}
            className="hidden gap-5 lg:flex"
            tiles={visible}
            {...{ retry, forget }}
            onOpen={setOpened}
          />
          {tiles.length > shown && (
            <More key={shown} onMore={() => setShown((count) => count + BATCH)} />
          )}
        </section>
      )}

      {opened && saved.has(opened) && (
        <ImageViewer
          images={images}
          start={images.findIndex(({ id }) => id === opened)}
          noun="image"
          src={(id) => imageUrl(id, "photo")}
          alt={(number) => `Inspiration ${number}`}
          removeLabel="Supprimer cette image"
          onClose={() => setOpened(null)}
          onRemove={(id) => {
            setOpened(null);
            const image = images.find((candidate) => candidate.id === id);
            if (image) remove(image, () => forget(id));
          }}
        />
      )}
    </>
  );
}

function Columns({
  tiles,
  count,
  className,
  onOpen,
  retry,
  forget,
}: {
  tiles: Tile[];
  count: number;
  className: string;
  onOpen: (id: string) => void;
  retry: () => void;
  forget: (id: string) => void;
}) {
  const numbers = new Map(tiles.map(({ id }, index) => [id, index + 1]));
  return (
    <div className={className}>
      {toColumns(tiles, count).map((column, index) => (
        <ul key={index} className="flex min-w-0 flex-1 flex-col gap-4 lg:gap-5">
          {column.map(({ id, src, ratio, status }) => (
            <li key={id} className="relative" style={{ aspectRatio: tileRatio(ratio) }}>
              <ImageTile
                src={src}
                status={status}
                noun="image"
                number={numbers.get(id)!}
                lazy
                onOpen={() => onOpen(id)}
                onRetry={retry}
                onAbandon={() => forget(id)}
              />
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

/** Montre la suite avant que la fin n'arrive à l'écran. Le bouton reste là pour le clavier. */
function More({ onMore }: { onMore: () => void }) {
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
        Voir plus d&apos;images
      </Button>
    </div>
  );
}
