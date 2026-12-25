"use client";

import { ChevronLeftIcon, ChevronRightIcon, Trash2Icon, XIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { photoUrl, type Photo } from "./photos";

/** Les photos en grand. On passe de l'une à l'autre en glissant : le défilement est natif. */
export function PhotoViewer({
  photos,
  start,
  onClose,
  onRemove,
}: {
  photos: Photo[];
  start: number;
  onClose: () => void;
  onRemove: (id: string) => void;
}) {
  const strip = useRef<HTMLDivElement | null>(null);
  const [current, setCurrent] = useState(Math.min(start, photos.length - 1));
  const shown = photos[Math.min(current, photos.length - 1)]!;

  // À l'ouverture seulement : la photo touchée est déjà en place, sans défilement visible.
  const attach = useCallback(
    (node: HTMLDivElement | null) => {
      strip.current = node;
      if (node) node.scrollLeft = start * node.clientWidth;
    },
    [start],
  );

  function go(step: number) {
    const node = strip.current;
    if (!node) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollTo({
      left: (current + step) * node.clientWidth,
      behavior: calm ? "instant" : "smooth",
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        data-journal=""
        showCloseButton={false}
        // Calé sur les bords : centré, un écran de largeur impaire laisserait voir un liseré.
        className="top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-background p-0 ring-0 sm:max-w-none"
      >
        <div className="flex items-center gap-2 px-5 pt-safe-4 pb-3">
          <Button variant="outline" size="icon" aria-label="Fermer" onClick={onClose}>
            <XIcon />
          </Button>
          <DialogTitle className="flex-1 text-center font-sans text-sm font-semibold tabular-nums">
            Photo {current + 1} sur {photos.length}
          </DialogTitle>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Retirer cette photo"
            onClick={() => onRemove(shown.id)}
          >
            <Trash2Icon strokeWidth={1.75} />
          </Button>
        </div>

        <div
          ref={attach}
          role="group"
          aria-label="Photos en grand"
          tabIndex={0}
          onScroll={({ currentTarget: { scrollLeft, clientWidth } }) => {
            if (clientWidth > 0) setCurrent(Math.round(scrollLeft / clientWidth));
          }}
          className="flex min-h-0 flex-1 snap-x snap-mandatory scrollbar-none overflow-x-auto overscroll-x-contain outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          {photos.map(({ id, width, height }, index) => (
            <div
              key={id}
              className="flex w-full shrink-0 snap-center items-center justify-center px-5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- privée, déjà réduite : l'optimiseur n'a pas la session. */}
              <img
                src={photoUrl(id, "photo")}
                alt={`Photo ${index + 1} de la page`}
                width={width}
                height={height}
                loading={index === start ? "eager" : "lazy"}
                decoding="async"
                className="h-auto max-h-full w-auto max-w-full rounded-2xl object-contain"
              />
            </div>
          ))}
        </div>

        <div className="box-content flex h-11 items-center justify-center gap-6 pt-3 pb-safe-6">
          {photos.length > 1 && (
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Photo précédente"
                disabled={current === 0}
                onClick={() => go(-1)}
              >
                <ChevronLeftIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Photo suivante"
                disabled={current >= photos.length - 1}
                onClick={() => go(1)}
              >
                <ChevronRightIcon />
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
