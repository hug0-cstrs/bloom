import { EllipsisIcon } from "lucide-react";
import { useState } from "react";
import type { Choice } from "@/components/bloom/choice-list";
import { ImageViewer } from "@/components/bloom/image-viewer";
import { UndoNotice } from "@/components/bloom/undo-notice";
import { Button } from "@/components/ui/button";
import { imageUrl, type Inspiration } from "./images";
import { InspirationSheet, type SheetTools } from "./inspiration-sheet";
import type { Wall } from "./use-wall";

/** Envoi en cours, ou dernière suppression à annuler. */
export function WallNotice({ wall, sending = 0 }: { wall: Wall; sending?: number }) {
  const { removed, pending, undo } = wall;
  const gone = removed?.kind === "quote" ? "Citation supprimée." : "Image supprimée.";
  const busy = sending > 0 && (sending === 1 ? "Envoi de l'image…" : `Envoi de ${sending} images…`);
  return (
    <UndoNotice
      text={busy || (removed && gone)}
      spoken={busy ? "Envoi en cours" : removed && gone}
      pending={pending}
      onUndo={removed && !busy ? undo : undefined}
    />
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
