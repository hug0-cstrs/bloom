import { sizedUrl, type ImageSize } from "@/lib/images/limits";

/** Même limite que la base (`journal_photos`). */
export const MAX_PHOTOS = 6;

export type Photo = { id: string; width: number; height: number; createdAt: string };

export const PHOTOS_URL = "/api/journal/photos";

export const photoUrl = (id: string, size: ImageSize) => sizedUrl(`${PHOTOS_URL}/${id}`, size);
