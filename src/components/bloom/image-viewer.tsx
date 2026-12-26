"use client";

import { ChevronLeftIcon, ChevronRightIcon, Trash2Icon, XIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { Noun } from "@/lib/images/limits";

/** Les images en grand. On passe de l'une à l'autre en glissant : le défilement est natif. */
export function ImageViewer({
  images,
  start,
  noun,
  src,
  alt,
  removeLabel,
  journal,
  onClose,
  onRemove,
}: {
  images: { id: string; width: number; height: number }[];
  start: number;
  noun: Noun;
  src: (id: string) => string;
  alt: (number: number) => string;
  removeLabel: string;
  /** Contenu du journal : caché dès que l'app passe en arrière-plan. */
  journal?: boolean;
  onClose: () => void;
  onRemove: (id: string) => void;
}) {
  const strip = useRef<HTMLDivElement | null>(null);
  const [current, setCurrent] = useState(Math.min(start, images.length - 1));
  const shown = images[Math.min(current, images.length - 1)]!;
  const name = noun === "photo" ? "Photo" : "Image";

  // À l'ouverture seulement : l'image touchée est déjà en place, sans défilement visible.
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
        data-journal={journal ? "" : undefined}
        showCloseButton={false}
        // Calé sur les bords : centré, un écran de largeur impaire laisserait voir un liseré.
        className="top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-background p-0 ring-0 sm:max-w-none"
      >
        <div className="flex items-center gap-2 px-5 pt-safe-4 pb-3">
          <Button variant="outline" size="icon" aria-label="Fermer" onClick={onClose}>
            <XIcon />
          </Button>
          <DialogTitle className="flex-1 text-center font-sans text-sm font-semibold tabular-nums">
            {name} {current + 1} sur {images.length}
          </DialogTitle>
          <Button
            variant="ghost"
            size="icon"
            aria-label={removeLabel}
            onClick={() => onRemove(shown.id)}
          >
            <Trash2Icon strokeWidth={1.75} />
          </Button>
        </div>

        <div
          ref={attach}
          role="group"
          aria-label={`${name}s en grand`}
          tabIndex={0}
          onScroll={({ currentTarget: { scrollLeft, clientWidth } }) => {
            if (clientWidth > 0) setCurrent(Math.round(scrollLeft / clientWidth));
          }}
          className="flex min-h-0 flex-1 snap-x snap-mandatory scrollbar-none overflow-x-auto overscroll-x-contain outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          {images.map(({ id, width, height }, index) => (
            <div
              key={id}
              className="flex w-full shrink-0 snap-center items-center justify-center px-5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- privée, déjà réduite : l'optimiseur n'a pas la session. */}
              <img
                src={src(id)}
                alt={alt(index + 1)}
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
          {images.length > 1 && (
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`${name} précédente`}
                disabled={current === 0}
                onClick={() => go(-1)}
              >
                <ChevronLeftIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`${name} suivante`}
                disabled={current >= images.length - 1}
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
