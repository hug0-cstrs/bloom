import { EllipsisIcon } from "lucide-react";
import { useState } from "react";
import type { Choice } from "@/components/bloom/choice-list";
import { ImageViewer } from "@/components/bloom/image-viewer";
import { Button } from "@/components/ui/button";
import { imageUrl, type Inspiration } from "./images";
import { InspirationSheet, type SheetTools } from "./inspiration-sheet";
import type { Wall } from "./use-wall";

/** Envoi en cours, ou dernière suppression à annuler. */
export function WallNotice({ wall, sending = 0 }: { wall: Wall; sending?: number }) {
  const { removed, pending, undo } = wall;
  const gone = removed?.kind === "quote" ? "Citation supprimée." : "Image supprimée.";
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
                : gone}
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
        {sending > 0 ? "Envoi en cours" : removed && gone}
      </p>
    </>
  );
}

/** Ce qui s'ouvre par-dessus le mur : l'image en grand et la feuille d'actions. */
export function WallLayers({ wall, universes }: { wall: Wall; universes: Choice[] }) {
  const { viewer, sheet } = wall;
  const tools: SheetTools = { universes, onFavorite: wall.favorite, onRemove: wall.remove };
  return (
    <>
      {viewer && viewer.images.length > 0 && (
        <ImageViewer
          images={viewer.images}
          start={viewer.start}
          noun="image"
          src={(id) => imageUrl(id, "photo")}
          alt={(number) => `Inspiration ${number}`}
          action={(id) => (
            <ViewerActions item={viewer.images.find((image) => image.id === id)!} {...tools} />
          )}
          onClose={viewer.close}
        />
      )}
      {sheet && <InspirationSheet {...sheet} {...tools} />}
    </>
  );
}

/** Dans la fenêtre de l'image, pour que la feuille s'ouvre par-dessus sans la refermer. */
function ViewerActions({ item, ...tools }: SheetTools & { item: Inspiration }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Actions sur cette image"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <EllipsisIcon />
      </Button>
      <InspirationSheet item={item} open={open} onOpenChange={setOpen} {...tools} />
    </>
  );
}
