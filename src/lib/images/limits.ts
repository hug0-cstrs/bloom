/** Mêmes limites que les espaces de stockage privés (D41, D51). */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Plus grand côté, en pixels : l'image, et sa vignette. */
export const IMAGE_SIDE = 1600;
export const THUMB_SIDE = 480;

export type ImageSize = "photo" | "vignette";

/** Comment l'écran la nomme : le journal parle de photos, Inspiration d'images. */
export type Noun = "photo" | "image";
export const THE: Record<Noun, string> = { photo: "la photo", image: "l'image" };

/** Adresse d'une image servie par Bloom, qui vérifie le compte à chaque lecture (D41). */
export const sizedUrl = (url: string, size: ImageSize) =>
  size === "vignette" ? `${url}?taille=vignette` : url;
