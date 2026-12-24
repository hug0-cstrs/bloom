/** Mêmes limites que la base (`journal_photos`) et que l'espace de stockage. */
export const MAX_PHOTOS = 6;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** Plus grand côté, en pixels : la photo, et sa vignette. */
export const PHOTO_SIDE = 1600;
export const THUMB_SIDE = 480;

export type Photo = { id: string; width: number; height: number; createdAt: string };

export type PhotoSize = "photo" | "vignette";

/** Même origine que Bloom : la route vérifie le compte à chaque lecture (D41). */
export function photoUrl(id: string, size: PhotoSize): string {
  return `/api/journal/photos/${id}${size === "vignette" ? "?taille=vignette" : ""}`;
}
