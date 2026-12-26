"use client";

import { useState } from "react";
import { ImagePicker } from "@/components/bloom/image-picker";
import { ImageTile } from "@/components/bloom/image-tile";
import { ImageViewer } from "@/components/bloom/image-viewer";
import { Button } from "@/components/ui/button";
import { photoUrl, type Photo } from "./photos";
import { usePagePhotos } from "./use-page-photos";

export function PagePhotos({
  entry,
  photos,
  createPage,
  disabled,
}: {
  entry: string;
  photos: Photo[];
  createPage: () => Promise<boolean>;
  disabled: boolean;
}) {
  const [opened, setOpened] = useState<number | null>(null);
  const { tiles, places, removed, pending, add, retry, remove, undo } = usePagePhotos({
    entry,
    saved: photos,
    createPage,
  });
  const sending = tiles.filter(({ status }) => status === "sending").length;

  return (
    <section aria-label="Photos de la page" className="mt-6 space-y-3">
      {tiles.length > 0 && (
        <ul className="grid grid-cols-3 gap-3">
          {tiles.map(({ id, src, status }, index) => (
            <li key={id} className="relative aspect-square">
              <ImageTile
                src={src}
                status={status}
                noun="photo"
                number={index + 1}
                disabled={disabled}
                onOpen={() => setOpened(index)}
                onRetry={retry}
                onAbandon={() => remove(id)}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2">
        {places > 0 && (
          <ImagePicker noun="photo" label="Ajouter une photo" disabled={disabled} onPick={add} />
        )}
        <p role="status" className="text-sm text-muted-foreground empty:hidden">
          {sending > 0
            ? sending === 1
              ? "Envoi de la photo…"
              : `Envoi de ${sending} photos…`
            : removed && "Photo retirée."}
        </p>
        {removed && sending === 0 && (
          <Button variant="secondary" size="sm" disabled={pending || disabled} onClick={undo}>
            Annuler
          </Button>
        )}
      </div>

      {opened !== null && photos.length > 0 && (
        <ImageViewer
          images={photos}
          start={opened}
          noun="photo"
          src={(id) => photoUrl(id, "photo")}
          alt={(number) => `Photo ${number} de la page`}
          removeLabel="Retirer cette photo"
          journal
          onClose={() => setOpened(null)}
          onRemove={(id) => {
            setOpened(null);
            remove(id);
          }}
        />
      )}
    </section>
  );
}
