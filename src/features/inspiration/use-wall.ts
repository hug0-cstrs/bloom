import { startTransition, useOptimistic, useState } from "react";
import { toast } from "sonner";
import { succeeds } from "@/lib/notify";
import { useRemoval } from "@/lib/use-removal";
import { deleteInspiration, restoreInspiration, setInspirationFavorite } from "./actions";
import type { Inspiration, InspirationImage } from "./images";

/**
 * Ce qu'on fait des inspirations affichées : ouvrir, favori, supprimer, annuler. À joindre à
 * `<WallNotice>` et `<WallLayers>`.
 */
export function useWall(inspirations: Inspiration[], onRemoved?: (id: string) => void) {
  const { removed, pending, remove, undo } = useRemoval<Inspiration>({
    onRemove: ({ id }) => deleteInspiration({ id }),
    onRestore: restoreInspiration,
  });
  const [items, showFavorite] = useOptimistic(
    inspirations,
    (all, { id, favorite }: { id: string; favorite: boolean }) =>
      all.map((item) => (item.id === id ? { ...item, favorite } : item)),
  );
  /** Les images de la vue au moment de l'ouverture : la suite ne change pas pendant qu'on glisse. */
  const [viewed, setViewed] = useState<{ start: number; ids: string[] } | null>(null);
  const [held, setHeld] = useState<{ item: Inspiration; open: boolean } | null>(null);

  const find = (id: string) => items.find((item) => item.id === id);

  function hold(id: string) {
    const item = find(id);
    if (item) setHeld({ item, open: true });
  }

  return {
    items,
    removed,
    pending,
    undo,
    hold,
    /** Image : en grand, parmi celles de la vue. Citation : sa feuille, où elle se lit en entier. */
    open(id: string, view: Inspiration[]) {
      if (find(id)?.kind !== "image") return hold(id);
      const ids = view.flatMap((item) => (item.kind === "image" ? [item.id] : []));
      setViewed({ start: ids.indexOf(id), ids });
    },
    favorite({ id, favorite }: Inspiration) {
      startTransition(async () => {
        showFavorite({ id, favorite: !favorite });
        if (await succeeds(setInspirationFavorite({ id, favorite: !favorite }))) {
          toast.success(favorite ? "Retirée de tes favoris." : "Ajoutée à tes favoris.");
        }
      });
    },
    remove(item: Inspiration) {
      setViewed(null);
      remove(item, () => onRemoved?.(item.id));
    },
    viewer: viewed && {
      start: viewed.start,
      images: viewed.ids.map(find).filter((item): item is InspirationImage => !!item),
      close: () => setViewed(null),
    },
    sheet: held && {
      // L'état à jour tant qu'elle existe ; supprimée, la feuille se referme sans se vider.
      item: find(held.item.id) ?? held.item,
      open: held.open,
      onOpenChange: (open: boolean) => setHeld({ ...held, open }),
    },
  };
}

export type Wall = ReturnType<typeof useWall>;
