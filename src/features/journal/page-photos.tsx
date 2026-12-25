"use client";

import { cn } from "cn";
import { CameraIcon, ImagePlusIcon, RotateCwIcon, XIcon } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { FOCUS } from "./entry-card";
import type { Photo } from "./photos";
import { PhotoViewer } from "./photo-viewer";
import { usePagePhotos, type Tile } from "./use-page-photos";

/** L'iPhone convertit de lui-même ses photos HEIC vers l'un de ces formats. */
const FORMATS = "image/jpeg,image/png,image/webp";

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
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState<number | null>(null);
  const { tiles, places, removed, pending, add, retry, remove, undo } = usePagePhotos({
    entry,
    saved: photos,
    createPage,
  });
  const sending = tiles.filter(({ status }) => status === "sending").length;

  function onPick({ target }: ChangeEvent<HTMLInputElement>) {
    const files = [...(target.files ?? [])];
    // Remis à zéro : la même photo peut être choisie de nouveau.
    target.value = "";
    if (files.length > 0) void add(files);
  }

  return (
    <section aria-label="Photos de la page" className="mt-6 space-y-3">
      {tiles.length > 0 && (
        <ul className="grid grid-cols-3 gap-3">
          {tiles.map((tile, index) => (
            <li key={tile.id} className="relative aspect-square">
              <PhotoTile
                tile={tile}
                number={index + 1}
                disabled={disabled}
                onOpen={() => setOpened(index)}
                onRetry={() => retry(tile.id)}
                onRemove={() => remove(tile.id)}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2">
        {places > 0 && (
          <>
            <Button
              variant="outline"
              className="bg-card"
              disabled={disabled}
              onClick={() => picker.current?.click()}
            >
              <ImagePlusIcon data-icon="inline-start" strokeWidth={1.75} />
              Ajouter une photo
            </Button>
            {/* Le sélecteur de photos d'Android ne propose pas l'appareil photo. Sur ordinateur,
                ce bouton ouvrirait le même choix de fichiers : il n'apparaît qu'au tactile. */}
            <Button
              variant="outline"
              size="icon"
              className="hidden bg-card pointer-coarse:inline-flex"
              aria-label="Prendre une photo"
              disabled={disabled}
              onClick={() => camera.current?.click()}
            >
              <CameraIcon strokeWidth={1.75} />
            </Button>
          </>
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
      <input
        ref={picker}
        type="file"
        accept={FORMATS}
        multiple
        hidden
        aria-label="Choisir des photos"
        onChange={onPick}
      />
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        aria-label="Photo prise avec l'appareil"
        onChange={onPick}
      />

      {opened !== null && photos.length > 0 && (
        <PhotoViewer
          photos={photos}
          start={opened}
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

function PhotoTile({
  tile: { src, status },
  number,
  disabled,
  onOpen,
  onRetry,
  onRemove,
}: {
  tile: Tile;
  number: number;
  disabled: boolean;
  onOpen: () => void;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const image = src ? (
    // eslint-disable-next-line @next/next/no-img-element -- privée, déjà réduite : l'optimiseur n'a pas la session.
    <img
      src={src}
      alt=""
      decoding="async"
      className={cn("size-full object-cover", status !== "saved" && "opacity-50")}
    />
  ) : null;
  const frame = "size-full overflow-hidden rounded-2xl border border-border bg-muted shadow-soft";

  if (status === "sending") {
    return <div className={cn(frame, "motion-safe:animate-pulse")}>{image}</div>;
  }
  if (status === "failed") {
    return (
      <>
        <button
          type="button"
          aria-label={`Réessayer d'envoyer la photo ${number}`}
          disabled={disabled}
          onClick={onRetry}
          className={cn(frame, FOCUS, "relative block")}
        >
          {image}
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid size-11 place-items-center rounded-full bg-card shadow-soft">
              <RotateCwIcon aria-hidden="true" className="size-5" />
            </span>
          </span>
        </button>
        <Button
          variant="outline"
          size="icon-xs"
          aria-label={`Abandonner la photo ${number}`}
          disabled={disabled}
          onClick={onRemove}
          className="absolute -top-2 -right-2 bg-card"
        >
          <XIcon />
        </Button>
      </>
    );
  }
  return (
    <button
      type="button"
      aria-label={`Agrandir la photo ${number}`}
      disabled={disabled}
      onClick={onOpen}
      className={cn(frame, FOCUS, "block")}
    >
      {image}
    </button>
  );
}
