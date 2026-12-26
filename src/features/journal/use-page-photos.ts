import { toast } from "sonner";
import type { TileStatus } from "@/components/bloom/image-tile";
import { onlySome } from "@/lib/images/limits";
import { useUploads } from "@/lib/images/use-uploads";
import { useRemoval } from "@/lib/use-removal";
import { deletePhoto, restorePhoto } from "./actions";
import { MAX_PHOTOS, PHOTOS_URL, photoUrl, type Photo } from "./photos";

/** Ce que l'écran montre : une photo enregistrée, ou une photo en route. */
type Tile = { id: string; src: string | null; status: TileStatus };

/** Les photos d'une page : celles du serveur, celles qui partent, et la dernière retirée. */
export function usePagePhotos({
  entry,
  saved,
  createPage,
}: {
  entry: string;
  saved: Photo[];
  /** Enregistre la page si elle est neuve : une photo a besoin d'une page. */
  createPage: () => Promise<boolean>;
}) {
  const { uploads, add, retry, forget } = useUploads({
    endpoint: PHOTOS_URL,
    noun: "photo",
    fields: { entry },
    before: createPage,
  });
  const removal = useRemoval<Photo>({
    onRemove: ({ id }) => deletePhoto({ id }),
    onRestore: (photo) => restorePhoto({ ...photo, entry }),
  });

  const savedIds = new Set(saved.map(({ id }) => id));
  const previews = new Map(uploads.map(({ id, preview }) => [id, preview]));
  const tiles: Tile[] = [
    ...saved.map(({ id }) => ({
      id,
      // L'aperçu déjà affiché reste en place : rien ne clignote après l'envoi.
      src: previews.get(id) ?? photoUrl(id, "vignette"),
      status: "saved" as const,
    })),
    ...uploads
      .filter(({ id }) => !savedIds.has(id))
      .map(({ id, preview, status }) => ({
        id,
        src: preview,
        status: status === "failed" ? ("failed" as const) : ("sending" as const),
      })),
  ];
  const places = Math.max(0, MAX_PHOTOS - tiles.length);

  function addToPage(files: File[]) {
    if (files.length > places) toast.error(onlySome(places, "photo"));
    void add(files.slice(0, places));
  }

  function remove(id: string) {
    const photo = saved.find((candidate) => candidate.id === id);
    if (photo) removal.remove(photo, () => forget(id));
    else forget(id);
  }

  return { ...removal, tiles, places, add: addToPage, retry, remove };
}
