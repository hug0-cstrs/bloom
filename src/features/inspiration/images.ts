import { sizedUrl, type ImageSize } from "@/lib/images/limits";

/** Même limite que la base (`inspirations`). */
export const MAX_INSPIRATIONS = 500;

export type InspirationImage = { id: string; width: number; height: number; createdAt: string };

export const IMAGES_URL = "/api/inspiration/images";

export const imageUrl = (id: string, size: ImageSize) => sizedUrl(`${IMAGES_URL}/${id}`, size);

/** Largeur sur hauteur : une image très étirée est recadrée dans la grille, jamais en grand. */
const NARROWEST = 0.6;
const WIDEST = 1.8;
export const tileRatio = (ratio: number) => Math.min(Math.max(ratio, NARROWEST), WIDEST);

/** Espace entre deux images, en part de la largeur d'une colonne. */
const GAP = 0.08;

/**
 * Répartit les images en colonnes : chacune va dans la plus courte. Ajouter la suite ne déplace
 * jamais celles qui sont déjà là.
 */
export function toColumns<Item extends { ratio: number }>(items: Item[], count: number): Item[][] {
  const columns = Array.from({ length: count }, () => ({ height: 0, items: [] as Item[] }));
  for (const item of items) {
    const shortest = columns.reduce((best, column) =>
      column.height < best.height ? column : best,
    );
    shortest.items.push(item);
    shortest.height += 1 / tileRatio(item.ratio) + GAP;
  }
  return columns.map((column) => column.items);
}
