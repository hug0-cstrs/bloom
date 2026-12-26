import { sizedUrl, type ImageSize } from "@/lib/images/limits";

/** Même limite que la base (`inspirations`). */
export const MAX_INSPIRATIONS = 500;
export const MAX_QUOTE = 280;
export const MAX_AUTHOR = 80;

type Common = {
  id: string;
  createdAt: string;
  favorite: boolean;
  /** Univers où elle est rangée. */
  universes: string[];
  /** Univers dont elle est la couverture. */
  covers: string[];
};
export type InspirationImage = Common & { kind: "image"; width: number; height: number };
export type InspirationQuote = Common & { kind: "quote"; quote: string; author: string };
export type Inspiration = InspirationImage | InspirationQuote;

/** Places restantes à partir desquelles l'écran prévient : le mur ne se remplit pas par surprise. */
const LOW_PLACES = 50;
export const FULL = `Ton mur est complet : ${MAX_INSPIRATIONS} inspirations. Supprimes-en une pour en ajouter une autre.`;

/** Ce que l'écran dit de la place restante, ou `null` tant qu'il y en a bien assez. */
export function placesNote(places: number): string | null {
  if (places > LOW_PLACES) return null;
  if (places <= 0) return FULL;
  return `Il te reste ${places === 1 ? "une place" : `${places} places`} sur ${MAX_INSPIRATIONS}.`;
}

export const quoted = (quote: string) => `«\u00a0${quote}\u00a0»`;

/** Le mur, limité aux inspirations d'un univers. */
export const wallHref = (universe: string) => `/inspiration?univers=${universe}`;

export const IMAGES_URL = "/api/inspiration/images";

export const imageUrl = (id: string, size: ImageSize) => sizedUrl(`${IMAGES_URL}/${id}`, size);

/** Largeur sur hauteur : une image très étirée est recadrée dans la grille, jamais en grand. */
const NARROWEST = 0.6;
const WIDEST = 1.8;
export const tileRatio = (ratio: number) => Math.min(Math.max(ratio, NARROWEST), WIDEST);

/** Proportions approchées d'une citation : elle prend la hauteur de son texte. */
export const quoteRatio = ({ quote, author }: { quote: string; author: string }) =>
  1 / (0.4 + Math.ceil((quote.length + 4) / 15) * 0.16 + (author ? 0.15 : 0));

/** Espace entre deux inspirations, en part de la largeur d'une colonne. */
const GAP = 0.08;

/**
 * Répartit les inspirations en colonnes : chacune va dans la plus courte. Ajouter la suite ne déplace
 * jamais celles qui sont déjà là.
 */
export function toColumns<Item extends { ratio: number }>(items: Item[], count: number): Item[][] {
  const columns = Array.from({ length: count }, () => ({ height: 0, items: [] as Item[] }));
  for (const item of items) {
    const shortest = columns.reduce((best, column) =>
      column.height < best.height ? column : best,
    );
    shortest.items.push(item);
    shortest.height += 1 / item.ratio + GAP;
  }
  return columns.map((column) => column.items);
}
